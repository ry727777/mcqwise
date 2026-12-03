# ⚡ BitWise — light CS MCQ practice site

React + Vite, **no backend, no database**. All data is static JSON. Total student download ≈ 70 KB gzipped.

## Run
```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # outputs /dist  → upload anywhere (GitHub Pages, Netlify, Vercel, Cloudflare Pages)
```

## Add / update questions

**Option A – Admin page (browser):** open `/#/admin` → login → type subject name → choose `.xlsx` →
check the preview → *Generate data files* → copy the 3 downloaded files into `public/data/` → redeploy.

**Option B – Command line:**
```bash
npm run build-data -- data-source/c-language.xlsx "C Language"
```

### Excel columns (same as your template)
`Type | Question | Option1..Option5 | CorrectAnswer | SampleAnswer | Difficulty | Marks | Explanation | Topic` (`Tag` is also accepted for older workbooks).

In the Admin page, enter the subject name and upload the workbook. Put one question on each row and its topic in the `Topic` (or `Tag`) column. You can download the sample workbook directly from the Admin page.

* Only `Objective` (1 correct) and `Multiple Choice` (e.g. `A,C,E`) rows are used. Other types are skipped.
* `CorrectAnswer` = option letters (A–E). `Marks` defaults to 1.
* Code in questions/options: wrap in triple backticks (```` ``` ````), inline code in single backticks.

## How answers stay hidden
`public/data/<subject>.json` has questions only. `<subject>.key.json` (answers + explanations)
is fetched only **after** the student clicks Submit.

⚠️ Honest limitation: on a static site this is "hidden from the UI", not "secret" — a determined
student can open DevTools → Network and see the key file. Fine for practice. For a graded exam you need
a tiny server/serverless function that does the checking.

## Admin password
Default `admin123`. Change it:
```bash
printf 'my-new-password' | sha256sum
```
paste the hash into `src/config.js` (`ADMIN_HASH`). This is a *soft* gate: the real protection is that
only you can deploy changes to the data files.

## Add a new subject later
Upload a new Excel with a different subject name (e.g. "Data Structures") — it appears on the home page automatically.
