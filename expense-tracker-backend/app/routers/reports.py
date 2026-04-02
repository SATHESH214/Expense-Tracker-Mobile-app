from io import BytesIO, StringIO
import csv
from datetime import date, timedelta

from fastapi import APIRouter, Depends, Query, HTTPException
from fastapi.responses import StreamingResponse
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

from app.database.session import get_database
from app.core.dependencies import get_current_user
from app.services.activity_log_service import log_activity

router = APIRouter(prefix="/reports", tags=["Reports"])


def apply_expense_filter(expenses: list[dict], filter_value: str) -> list[dict]:
    today = date.today()
    today_str = today.isoformat()

    if filter_value == "today":
        return [
            expense for expense in expenses
            if expense.get("expense_date") == today_str
        ]

    if filter_value == "week":
        start_of_week = (today - timedelta(days=today.weekday())).isoformat()
        return [
            expense for expense in expenses
            if expense.get("expense_date") and expense["expense_date"] >= start_of_week
        ]

    if filter_value == "month":
        start_of_month = today.replace(day=1).isoformat()
        return [
            expense for expense in expenses
            if expense.get("expense_date") and expense["expense_date"] >= start_of_month
        ]

    return expenses


async def get_filtered_expenses(db, current_user_id, filter_value: str):
    expenses = await db.expenses.find({
        "user_id": current_user_id
    }).sort([
        ("expense_date", 1),
        ("created_at", 1),
    ]).to_list(length=None)

    expenses = apply_expense_filter(expenses, filter_value)

    category_ids = list({
        expense["category_id"]
        for expense in expenses
        if expense.get("category_id") is not None
    })

    categories = []
    if category_ids:
        categories = await db.categories.find({
            "_id": {"$in": category_ids}
        }).to_list(length=None)

    category_map = {
        category["_id"]: category.get("category_name", "Other")
        for category in categories
    }

    return [
        (expense, category_map.get(expense.get("category_id"), "Other"))
        for expense in expenses
    ]


def safe_text(value, max_len=20):
    if not value:
        return "-"
    text = str(value).strip()
    if len(text) <= max_len:
        return text
    return text[: max_len - 3] + "..."


@router.get("/csv")
async def download_csv_report(
    filter: str = Query(default="all"),
    db=Depends(get_database),
    current_user: dict = Depends(get_current_user)
):
    try:
        expense_rows = await get_filtered_expenses(db, current_user["_id"], filter)

        output = StringIO()
        writer = csv.writer(output)

        writer.writerow([
            "Date",
            "Time",
            "Category",
            "Amount",
            "Vendor / Payee",
            "Payment Method",
            "Payment Bank",
            "Payment By",
            "Description",
            "Notes",
            "Recurring",
            "Recurring Frequency",
            "Receipt Attached",
        ])

        total = 0
        bank_totals = {}
        person_totals = {}
        recurring_total = 0
        one_time_total = 0

        for expense, category_name in expense_rows:
            amount_value = float(expense.get("amount", 0))
            total += amount_value

            if expense.get("payment_bank"):
                bank_totals[expense["payment_bank"]] = bank_totals.get(expense["payment_bank"], 0) + amount_value

            if expense.get("payment_by"):
                person_totals[expense["payment_by"]] = person_totals.get(expense["payment_by"], 0) + amount_value

            if expense.get("is_recurring"):
                recurring_total += amount_value
            else:
                one_time_total += amount_value

            writer.writerow([
                str(expense.get("expense_date") or ""),
                str(expense.get("expense_time")) if expense.get("expense_time") else "",
                category_name or "Other",
                amount_value,
                expense.get("vendor_name") or "",
                expense.get("payment_type") or "",
                expense.get("payment_bank") or "",
                expense.get("payment_by") or "",
                expense.get("description") or "",
                expense.get("notes") or "",
                "Yes" if expense.get("is_recurring") else "No",
                expense.get("recurring_frequency") or "",
                "Yes" if expense.get("receipt_path") else "No",
            ])

        writer.writerow([])
        writer.writerow(["", "", "Total Spending", total, "", "", "", "", "", "", "", "", ""])
        writer.writerow(["", "", "Recurring Total", recurring_total, "", "", "", "", "", "", "", "", ""])
        writer.writerow(["", "", "One-Time Total", one_time_total, "", "", "", "", "", "", "", "", ""])

        writer.writerow([])
        writer.writerow(["Bank-wise Summary"])
        writer.writerow(["Payment Bank", "Total Spending"])
        for bank_name, bank_total in sorted(bank_totals.items()):
            writer.writerow([bank_name, bank_total])

        writer.writerow([])
        writer.writerow(["Person-wise Spending"])
        writer.writerow(["Payment By", "Total Spending"])
        for person_name, person_total in sorted(person_totals.items()):
            writer.writerow([person_name, person_total])

        output.seek(0)

        await log_activity(
            db=db,
            user_id=str(current_user["_id"]),
            action="REPORT_DOWNLOAD_CSV",
            module="REPORTS",
            details=f"CSV report downloaded with filter: {filter}"
        )

        return StreamingResponse(
            iter([output.getvalue()]),
            media_type="text/csv",
            headers={
                "Content-Disposition": f"attachment; filename=expense_report_{filter}.csv"
            },
        )

    except Exception as e:
        print("CSV report error:", repr(e))
        raise HTTPException(status_code=500, detail=f"Failed to generate CSV report: {str(e)}")


@router.get("/pdf")
async def download_pdf_report(
    filter: str = Query(default="all"),
    db=Depends(get_database),
    current_user: dict = Depends(get_current_user)
):
    try:
        expense_rows = await get_filtered_expenses(db, current_user["_id"], filter)

        buffer = BytesIO()
        pdf = canvas.Canvas(buffer, pagesize=A4)

        width, height = A4
        y = height - 50

        total = 0
        recurring_total = 0
        one_time_total = 0
        bank_totals = {}
        person_totals = {}

        pdf.setFont("Helvetica-Bold", 16)
        pdf.drawString(50, y, "Expense Report")
        y -= 30

        pdf.setFont("Helvetica", 11)
        pdf.drawString(50, y, f"User: {current_user.get('name')} ({current_user.get('email')})")
        y -= 20
        pdf.drawString(50, y, f"Filter: {filter.title()}")
        y -= 20
        pdf.drawString(50, y, f"Generated on: {date.today()}")
        y -= 28

        pdf.setFont("Helvetica-Bold", 10)
        pdf.drawString(35, y, "Date")
        pdf.drawString(78, y, "Time")
        pdf.drawString(115, y, "Category")
        pdf.drawString(175, y, "Amount")
        pdf.drawString(230, y, "Vendor")
        pdf.drawString(300, y, "Payment")
        pdf.drawString(355, y, "Bank")
        pdf.drawString(405, y, "By")
        pdf.drawString(470, y, "Rec")
        pdf.drawString(505, y, "Rcpt")
        y -= 18

        pdf.setFont("Helvetica", 8.5)

        for expense, category_name in expense_rows:
            if y < 75:
                pdf.showPage()
                y = height - 50

                pdf.setFont("Helvetica-Bold", 10)
                pdf.drawString(35, y, "Date")
                pdf.drawString(78, y, "Time")
                pdf.drawString(115, y, "Category")
                pdf.drawString(175, y, "Amount")
                pdf.drawString(230, y, "Vendor")
                pdf.drawString(300, y, "Payment")
                pdf.drawString(355, y, "Bank")
                pdf.drawString(405, y, "By")
                pdf.drawString(470, y, "Rec")
                pdf.drawString(505, y, "Rcpt")
                y -= 18
                pdf.setFont("Helvetica", 8.5)

            amount_value = float(expense.get("amount", 0))
            total += amount_value

            if expense.get("payment_bank"):
                bank_totals[expense["payment_bank"]] = bank_totals.get(expense["payment_bank"], 0) + amount_value

            if expense.get("payment_by"):
                person_totals[expense["payment_by"]] = person_totals.get(expense["payment_by"], 0) + amount_value

            if expense.get("is_recurring"):
                recurring_total += amount_value
            else:
                one_time_total += amount_value

            pdf.drawString(35, y, safe_text(expense.get("expense_date"), 10))
            pdf.drawString(78, y, safe_text(expense.get("expense_time"), 5) if expense.get("expense_time") else "-")
            pdf.drawString(115, y, safe_text(category_name or "Other", 12))
            pdf.drawString(175, y, f"{amount_value:.2f}")
            pdf.drawString(230, y, safe_text(expense.get("vendor_name") or "-", 12))
            pdf.drawString(300, y, safe_text(expense.get("payment_type") or "-", 10))
            pdf.drawString(355, y, safe_text(expense.get("payment_bank") or "-", 8))
            pdf.drawString(405, y, safe_text(expense.get("payment_by") or "-", 10))
            pdf.drawString(470, y, "Yes" if expense.get("is_recurring") else "No")
            pdf.drawString(505, y, "Yes" if expense.get("receipt_path") else "No")
            y -= 14

        y -= 10
        if y < 140:
            pdf.showPage()
            y = height - 50

        pdf.setFont("Helvetica-Bold", 12)
        pdf.drawString(50, y, "Report Summary")
        y -= 20

        pdf.setFont("Helvetica", 10)
        pdf.drawString(60, y, f"Total Spending: Rs. {total:.2f}")
        y -= 16
        pdf.drawString(60, y, f"Recurring Total: Rs. {recurring_total:.2f}")
        y -= 16
        pdf.drawString(60, y, f"One-Time Total: Rs. {one_time_total:.2f}")
        y -= 24

        pdf.setFont("Helvetica-Bold", 12)
        pdf.drawString(50, y, "Bank-wise Summary")
        y -= 18
        pdf.setFont("Helvetica", 10)

        if bank_totals:
            for bank_name, bank_total in sorted(bank_totals.items()):
                if y < 50:
                    pdf.showPage()
                    y = height - 50
                pdf.drawString(60, y, f"{bank_name}: Rs. {bank_total:.2f}")
                y -= 16
        else:
            pdf.drawString(60, y, "No bank-wise expense data available")
            y -= 16

        y -= 10
        if y < 70:
            pdf.showPage()
            y = height - 50

        pdf.setFont("Helvetica-Bold", 12)
        pdf.drawString(50, y, "Person-wise Spending")
        y -= 18
        pdf.setFont("Helvetica", 10)

        if person_totals:
            for person_name, person_total in sorted(person_totals.items()):
                if y < 50:
                    pdf.showPage()
                    y = height - 50
                pdf.drawString(60, y, f"{person_name}: Rs. {person_total:.2f}")
                y -= 16
        else:
            pdf.drawString(60, y, "No person-wise expense data available")
            y -= 16

        pdf.save()
        buffer.seek(0)

        await log_activity(
            db=db,
            user_id=str(current_user["_id"]),
            action="REPORT_DOWNLOAD_PDF",
            module="REPORTS",
            details=f"PDF report downloaded with filter: {filter}"
        )

        return StreamingResponse(
            buffer,
            media_type="application/pdf",
            headers={
                "Content-Disposition": f"attachment; filename=expense_report_{filter}.pdf"
            },
        )

    except Exception as e:
        print("PDF report error:", repr(e))
        raise HTTPException(status_code=500, detail=f"Failed to generate PDF report: {str(e)}")


@router.get("/expense-distribution")
async def get_expense_distribution(
    filter: str = Query(default="all"),
    db=Depends(get_database),
    current_user: dict = Depends(get_current_user)
):
    try:
        expense_rows = await get_filtered_expenses(db, current_user["_id"], filter)

        category_totals = {}

        for expense, category_name in expense_rows:
            amount_value = float(expense.get("amount", 0))
            category_totals[category_name] = category_totals.get(category_name, 0) + amount_value

        await log_activity(
            db=db,
            user_id=str(current_user["_id"]),
            action="VIEW_EXPENSE_DISTRIBUTION",
            module="REPORTS",
            details=f"Expense distribution viewed with filter: {filter}"
        )

        return [
            {
                "category": category,
                "total": float(total)
            }
            for category, total in sorted(category_totals.items(), key=lambda x: x[1], reverse=True)
        ]

    except Exception as e:
        print("Expense distribution error:", repr(e))
        raise HTTPException(status_code=500, detail=f"Failed to fetch expense distribution: {str(e)}")