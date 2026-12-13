# MRB Cleaning & Services: website and staff portal

- `index.html` is the public website, with contact details and a staff login link.
- `app.html` is the staff web app. It has a dashboard for each role:

| Role | Fills in | Sees |
|---|---|---|
| Super Admin | Any form | Everything an Executive sees, plus **Team** (add staff, set roles) and **Preview as…** to see the app exactly as any person or role sees it |
| Executive | Any form | Like a manager: everything (overview, site checks, review queue, urgent issues, jobs, who is working, sales, low stock, work distribution). Reviews any report, including their own, and sends client reports |
| Admin | Cleaning Supervisor Shift Report and Handover, Daily Shift Report & Handover (client), plus any Team Leader form | Weekly schedule (calendar), jobs, clients, who is working, sales and payments. Site checks with a review queue, attendance, stock per site. Reviews Team Leader checks and client reports (not their own), sends client reports and assigns each site's handover |
| Team Leader | Daily Site Inspection (opening check / closing inspection), Stock Count & Replenishment, Cleaning Service Report | Site checks and stock per site |
| Worker | Cleaning Service Report | Their jobs, geotagged photos, supplies used |
| Restocker | Stock Count & Replenishment | Stock levels, shopping list, restocks, usage history |

**Report flow** (from the Mr. B templates): Team Leader → closing inspection and stock count · Admin → supervisor shift report and handover, then the client Daily Shift Report (one click fills it in from that day's inspection, shift report and stock) · Manager → **Reviewed by** (follow-up closed, close-out reference) → **Date sent** to the client. Reviews and sends are written into the Sheet and appended to the report's Google Doc.

**Old role names.** Staff rows that still say owner, scheduler, sales or supervisor become Super Admin or Admin, and cleaner becomes worker, the first time the new backend runs.

**Several roles.** A person can have more than one role (for example Team Leader + Worker). They see every page and form those roles allow, and their Overview combines the parts each role needs. The owner can preview any person (all their roles together) or any single role.

**Profile photos.** By default everyone shows their Google account photo (saved in the Staff sheet's GooglePhoto column when they sign in). Click your name at the top right to upload a different photo; it is stored as a small square JPEG in the Photo column. "Use Google photo" switches back.

Everything is stored in the Super Admin's Google account (the one that runs the backend):

- **Google Sheet** "MRB Cleaning – Operations": Staff, Clients, Jobs, TimeLog, Photos, Signoffs, Reports, Inventory (per site), StockMoves and Sales tabs. You can download it as an Excel file at any time.
- **In-app forms** replace the Google Forms and Word templates in the "Mr. B" Drive folder, with the same questions and answer choices:
  - Daily Site Inspection
  - Stock Count & Replenishment
  - Cleaning Supervisor Shift Report and Handover (Cleaning_Supervisor_Shift_Report_and_Handover_Template.docx)
  - Daily Shift Report & Handover – client (Mr_B_Shift_Report.docx)
  - Cleaning Service Report (Mr_B_Service_Report.docx)

  Closing inspections, supervisor shift reports, client daily reports and service reports each become a Google Doc in `Reports/<site>`. Stock counts update the stock levels for that site.
- Sites are set in `js/config.js` (`SITES`). The 18 stock items are listed in `js/forms.js`.
- **Google Drive** folder "MRB Cleaning App": geotagged photos (one folder per job), signatures and job reports.
- **Google Docs**: one job report per sign-off, with photos, signature, location and device details.
- **Google Calendar** "MRB Cleaning Jobs": every job, kept in sync.

**Camera only.** Every geotagged photo is taken with the live camera inside the app; there is no option to upload a file, so each photo is taken at that moment on that device. If the camera or location is blocked, the app says how to allow it.

**Send to client.** After review, **Send to client** emails the report from the app with the PDF attached (replies go to the sender), with an optional "Rate our service" link, and marks it as Sent. **Sent another way** just marks it.

**Client feedback.** Supervisors and Team Leaders tap **Ask a client** (Site checks) or fill in the client's email in the Daily Shift Report. The client gets an email with a one-time link to feedback.html: 1–5 stars, comments with quick phrases, and requests. Answers go to the Feedback sheet and show in the app.

**PDF reports.** Each report with a Google Doc also gets a PDF in the same Drive folder. The PDF is refreshed when the report is reviewed or marked as sent, and the app links to it.

**Geotagged photos.** The address, GPS position, accuracy, date and time (with GMT offset), staff name, caption and device are stamped onto each photo. A SHA-256 fingerprint is saved with it, and the server checks that fingerprint against the uploaded file.

**Sign-offs.** Each sign-off records:
- the signer's name, role, rating and comments, plus their drawn signature
- the time and GPS position
- the device used: model, operating system, browser, screen, language, time zone, and a device ID saved on that phone
- a SHA-256 fingerprint of all of the above

Without setup the app runs in **demo mode**, using sample data that is saved only in that browser.

---

## One-time setup (about 20 minutes)

Use the Google account that should own the business data (for example mrbcleaning.au@gmail.com).

### 1. Create the Google sign-in key (OAuth Client ID)
1. Go to <https://console.cloud.google.com> and create a project named **MR. B Portal**.
2. Open **APIs & Services → OAuth consent screen**:
   - Choose **External**.
   - Set the app name to **MR. B Portal** and add your support email.
   - Save, then click **Publish app** so any staff Gmail can sign in. Only the basic name and email scopes are used, so Google does not need to review the app.
3. Open **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - Set the type to **Web application**.
   - Under **Authorized JavaScript origins**, add `https://lemonaidexxx.github.io`.
   - Click Create and copy the **Client ID**. It ends in `.apps.googleusercontent.com`.

### 2. Create the backend (Google Apps Script)
1. Go to <https://script.google.com> and click **New project**. Rename it **MRB Cleaning backend**.
2. Replace everything in `Code.gs` with the contents of [`apps-script/Code.gs`](apps-script/Code.gs).
3. On line 21, paste your Client ID into `GOOGLE_CLIENT_ID`.
4. Open **Project Settings (gear icon)** and tick **Show "appsscript.json"**. Back in the editor, replace that file's contents with [`apps-script/appsscript.json`](apps-script/appsscript.json).
5. Choose **setup** in the function dropdown and click **Run**, then approve the permissions. The log shows the links to your new Sheet and Drive folder. You are added as the Super Admin.
6. Click **Deploy → New deployment**:
   - Set the type to **Web app**.
   - Set Execute as to **Me**.
   - Set Who has access to **Anyone**.
   - Click Deploy and copy the **Web app URL**. It ends in `/exec`.

   "Anyone" only means the address can be reached. Every request still needs a Google sign-in from someone on the Staff list.

### 3. Connect the website
In `js/config.js`, fill in the two values below and commit:
```js
API_URL: 'https://script.google.com/macros/s/…/exec',
GOOGLE_CLIENT_ID: '….apps.googleusercontent.com',
```

### 4. Add your staff
1. Open `https://lemonaidexxx.github.io/mrbcleaningservices/app.html` and sign in.
2. Go to **Team → Add staff**.
3. Enter each person's Google email and tick their roles. Team Leaders (Tareq, Nicca, John Marco, Christian) get **Team Leader**; your site supervisor gets **Site Supervisor**.

### When you change `Code.gs` later
Go to **Deploy → Manage deployments**, edit the deployment, set **Version** to **New version**, then click **Deploy**. The URL stays the same.

## Notes
- Phones must allow **location** for the site. GPS needs the `https://` address, which GitHub Pages provides.
- Staff can add the app to their home screen. In the browser menu, choose **Add to Home screen**.
- Photos and reports stay private in that account's Drive. Staff see their own photos in the app.

## Stock Count reference photos

Each Stock Count item shows a small photo of the exact product used on site (`assets/stock/`). Tap it to see it bigger.
Product shots come from retailer and maker product pages: Chemist Warehouse, Di Pacci, TerryWhite Chemmart, Crystalwhite,
Galipo Foods, Discount Chemist, Umall, Grocerize (Coles image), Office Choice and Bundaberg Sugar. Where no clean shot of the
exact product could be found (Dettol Tropical Burst wipes, Dettol Lavender disinfectant, Sabco mop heads, toilet brush, toilet bin),
the photo was taken on site by MRB. The spoons photo is "4 matching teaspoons" by Smirkybec (Wikimedia Commons, CC BY-SA 4.0).

To change a photo, replace the file in `assets/stock/` (keep the same name) or edit `img` in `STOCK_ITEMS` in `js/forms.js`.
When an item is renamed, keep its previous name in `was` so existing Inventory rows are matched and renamed rather than duplicated.
