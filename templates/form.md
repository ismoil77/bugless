# Form (create, edit, settings)
Use when the diff adds or changes a form, inputs or validation.
- Happy path: fill every field with prepared data, save, the result is visible after reload.
- Required fields empty; one field at a time empty.
- Wrong formats: email, phone, date, number with letters, negative and zero.
- Limits: maximum length, very long text without spaces, emoji, `<b>html</b>`.
- Double click on Save: one record, the button is disabled while saving.
- Server error or network off while saving: a clear message, the input is not lost.
- Leaving with unsaved changes; Back button.
- Keyboard only: Tab order, Enter submits.
- Narrow screen (360 px): nothing overlaps, the button is reachable.
