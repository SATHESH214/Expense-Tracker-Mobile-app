import resend

from app.core.config import settings

if settings.RESEND_API_KEY:
    resend.api_key = settings.RESEND_API_KEY


def send_password_reset_email(to_email: str, reset_link: str):
    if not settings.RESEND_API_KEY or not settings.MAIL_FROM:
        return {
            "success": False,
            "message": "Email service is not configured"
        }

    html = f"""
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>Password Reset Request</h2>
        <p>We received a request to reset your password.</p>
        <p>Click the button below to reset your password:</p>
        <p>
            <a href="{reset_link}"
               style="display: inline-block; padding: 12px 20px; background-color: #2563eb; color: white; text-decoration: none; border-radius: 6px;">
               Reset Password
            </a>
        </p>
        <p>This link will expire in 15 minutes.</p>
        <p>If you did not request this, you can safely ignore this email.</p>
    </div>
    """

    params = {
        "from": settings.MAIL_FROM,
        "to": [to_email],
        "subject": "Reset your password",
        "html": html,
    }

    return resend.Emails.send(params)