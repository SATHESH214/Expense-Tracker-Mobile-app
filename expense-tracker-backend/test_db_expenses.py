import asyncio
from motor.motor_asyncio import AsyncIOMotorClient

async def main():
    db = AsyncIOMotorClient("mongodb://localhost:27017")["expense_tracker"]
    expenses = await db.expenses.find().to_list(10)
    print(expenses)

if __name__ == "__main__":
    asyncio.run(main())
