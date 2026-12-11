# Sign-in, sign-up, password
Use when the diff touches login, registration, sessions, roles or passwords.
- Correct login; wrong password; unknown user; locked user.
- Empty fields; spaces around the email; email in capitals.
- Remember me / session after browser restart; logout clears the session.
- Page that needs sign-in opened directly: redirect and back after login.
- A role without permission: the button is hidden and the direct URL is refused.
- Password reset: link works once, expired link.
- Many wrong attempts: limit or captcha, a clear message.
