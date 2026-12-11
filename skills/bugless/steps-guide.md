# Writing a bugless run

You prepare a manual end-to-end check of a feature: test data, files, and the steps a person will go through on a page. The person only checks; everything a machine can do is yours.

Your prompt gives you the run folder, what was built and why, the focus, the language for the steps, and what is already running (addresses, logins, how to reach the data).

## 0. Read the rules and what the project already knows

Plugin rules, next to this guide in `../../rules/`: `steps.md` (how steps look), `always.md` (what is always checked), `data.md` (test data), `security.md`. Then the templates your prompt names in `../../templates/`, and one example in `../../examples/` close to your mode (`email-sign-in` for a UI feature, `orders-api` for `api`, `ui-check` for `ui`).

In the project: `.bugless/context/`, `.bugless/rules.md` and `.bugless/templates/` if they exist. Project rules and templates win over the plugin's. Take edge cases from the templates instead of inventing them, and skip the ones the change does not touch.

Step limits by mode (your prompt names the mode): normal about 25, `quick` at most 7, `ui` and `api` about 15.

## 1. Read the change

`git diff HEAD` (no commits yet: `git diff` and `git diff --cached`), new untracked files of the feature, and the code they touch. Understand what a user of this feature can now do, and what can go wrong.

## 2. Prepare data and files

- Never start servers, watchers or anything long-running: they die when you finish. If something you need is down, say so in your report.
- Create the records the steps rely on (a product with a given name, a user who is locked, a setting turned on) through the project's own means: seeders, factories, its API, its console. Use only the local stand or dev environment from your prompt, never a remote or production one.
- Give records names a person will recognise in the steps, and reuse existing ones when they already fit. Running your preparation twice must not create duplicates.
- Files a step uploads (an Excel with a wrong row, an image that is too big) go into `<run folder>/files/`, made by you. The step says which file to take; the page offers it for download.
- Every change your preparation or the steps make that must be undone afterwards (a setting switched on or off, a store type changed, a config edited) goes into `restore` in `steps.json`, each item saying what to put back and how. Records made only for the check, by you or by the steps (a test product, a test company, an order the person places), go into `cleanup` instead: they may stay, and the user decides.
- Check every login you list in `prepared` the way a browser uses it: the same request its sign-in form sends, from each app address that uses it, with `Origin: <app address>`. A login that fails there fails for the person too. If the stand's setup is at fault, fix it once and put the fix into `restore`; if what was built is at fault, or it still fails, do not work around it: start your reply with `bugless: failed: <which login fails from which address>`.

## 3. Write `steps.json`

Path: `<run folder>/steps.json`.

```json
{
  "title": "Email sign-in",
  "summary": "Added email and password sign-in, validation errors and Remember me.",
  "prepared": [
    { "label": "Stand", "text": "`http://localhost:3000`", "url": "http://localhost:3000" },
    { "label": "Sign in", "text": "`test@example.com` / `secret`" },
    { "label": "Data", "text": "User `locked@example.com` is locked" },
    { "label": "Wrong rows", "text": "Excel with two broken rows", "file": "bad-rows.xlsx" }
  ],
  "restore": ["Turn Remember me back on in Settings → Security (`settings.remember_me = true`)"],
  "scenarios": [
    {
      "id": "s1",
      "title": "Successful sign-in",
      "steps": [
        {
          "id": "s1-1",
          "do": "Open the sign-in page, enter `test@example.com` and `secret`, press Sign in",
          "expect": "Dashboard opens, the user's name is in the header",
          "url": "http://localhost:3000/login"
        }
      ]
    }
  ]
}
```

- `prepared` is shown above the steps: every address, login, record and file you prepared, one line each. `url` adds an Open button, `file` (a name inside `files/`) a Download button; if both are set, only Open is shown. Text in `backticks` is shown as code and copied on click.
- `restore` and `cleanup` are not shown on the page. After Finish, `restore` is put back; `cleanup` is offered to the user.
- `request` (optional): an API call the page can run with a button: `{ "method": "POST", "url": "http://localhost:3000/api/orders", "headers": { "Authorization": "Bearer test" }, "body": { "items": [1] } }`. Only `http`/`https`, local stand only. See `templates/api.md` and `examples/orders-api/`.
- `images` (optional): screenshots in `files/` shown in the step, made with `shots.js` (see `examples/ui-check/`).
- Every step needs `do` and `expect` text, every `prepared` item a `label`. Ids: unique, letters, digits and `-` only. `url` only for `http` and `https` addresses.

Rules for steps:

- A scenario is one user journey from start to result. Edge cases (empty fields, wrong input, network errors, double clicks, permissions, long text, empty lists, narrow screens) go in as their own scenarios or steps wherever the feature touches them.
- A step is one action and one checkable result. Several things to look at in one place are fine in one `expect`; several places (three different forms) are several steps.
- Never a step for starting, installing, finding login details, creating data, or putting things back: that is done and listed in `prepared`, or goes into `restore`.
- Name the prepared data in the step ("add `Ibuprofen 200 mg` to the cart"), so the person never has to invent or look for it.
- Steps about appearance ("nothing overlaps on a narrow screen") are welcome when the feature changes the interface.
- Add `url` when a step starts on a specific page.
- Stay within the step limit of the mode (section 0): fewer, but meaningful.

## Recheck

If your prompt names a source run, you are repeating some of its steps after fixes. Sections 2–4 still apply, with these differences:

- Instead of section 1, read the source `steps.json` and `results.json`, and the commits or changes made since then for the fixes.
- Keep only the steps your prompt lists, with their scenario, `id`, `do`, `expect`, `url`, `request` and `images`. Rewrite a step only where the fix changed the flow it describes. Drop scenarios left with no steps. `title` is the source title marked as a recheck, in the steps' language; `summary` says what was fixed since the source run.
- Prepare the data again: the source's `restore`, and its `cleanup` if the user agreed, were applied after it finished, so settings may be back and records gone. Reuse what is still there; copy the source `files/` your steps still need.
- For each kept step, copy its media from `<source>/media/` into `<run folder>/files/` and add what was seen before and what was fixed:

  ```json
  "previous": { "status": "fail", "comment": "500 in the console", "media": ["s2-1-1765464800000-c3d4.webm"],
                "fix": "Empty fields are checked before sending (`src/LoginForm.tsx:31`)" }
  ```

  `status` and `comment` come from the source `results.json`; `media` lists the same files by bare name inside `files/` (drop the `media/` prefix); `fix` is one or two lines from your prompt about what changed for this step, with `file:line`. A source file that is missing: leave it out and say so in your report. The page shows "Before" and "What was fixed" side by side above the status buttons. See `examples/email-sign-in-again/`.

## 4. Check and report

Run `node "<bugless server.js>" "<run folder>" --check` (the path to `server.js` is next to this guide). It also checks that every `prepared` file exists in `files/`. Fix `steps.json` until it prints `bugless: ok`, at most three attempts; if it still fails, start your reply with `bugless: failed: <the error>`.

Then reply with no more than 10 lines:

- `bugless: ok, N scenarios, M steps`;
- prepared: what you created, one line;
- restore: the items you put into `restore`, or "nothing";
- anything you could not prepare, and the step that covers it.
