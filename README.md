# Gather

A static group dinner planner. There is no build step. With Firebase configured, everyone with an event link can see changes live. Until then, Gather runs in **Demo** mode: data is kept only in the current browser and links do not share data across devices or browsers.

## 1. Set up Firebase

1. Go to [Firebase console](https://console.firebase.google.com/) and create a project.
2. Open **Authentication → Sign-in method**, enable **Anonymous**, and save.
3. Open **Build → Firestore Database**, create a database, and choose a location. In the **Rules** tab, replace the rules with the contents of `firestore.rules` and publish them.
4. In **Project settings → General**, register a web app. Copy its Firebase configuration values into `js/firebase-config.js`. You need `apiKey`, `authDomain`, `projectId`, and `appId`; leave the property names unchanged.
5. In **Authentication → Settings → Authorized domains**, add `YOUR-USERNAME.github.io`. Add any custom domain you use too. For local testing, make sure `localhost` is authorized.
6. Reload Gather. The Demo badge should disappear. Create a new event after connecting Firebase; demo events are not uploaded automatically.

Firebase's web configuration is **not a secret**. Firestore security rules, not a hidden API key, control access. Event links act as bearer links: anyone who has one and can sign in anonymously can read its contents and participate. Anonymous authentication is not proof of a person's real identity, and clearing browser data can create a new identity. Do not use this app for sensitive information. Firebase free-tier limits apply, and App Check, billing alerts, and quotas are recommended for public deployments. The rules limit document sizes and who can edit a person's record; Firestore rules cannot validate every element of an arbitrary list, so they do not provide comprehensive input validation or prevent abuse by determined users.

## 2. Test locally

From the folder containing `index.html`, run:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000/`. Modules must be served over HTTP; opening the HTML file directly is not supported.

## 3. Push to GitHub

Create an empty GitHub repository named `gather`, then run these commands from the Gather project folder. Replace `YOUR-USERNAME` with your GitHub username:

```sh
git init
git add index.html css/style.css js/app.js js/store.js js/firebase-config.js firestore.rules README.md public/gather-table.png public/botanical-background.png
git commit -m "Add Gather dinner planner"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/gather.git
git push -u origin main
```

If the folder is already a Git repository or already has an `origin` remote, use its existing Git setup instead of running `git init` or adding another `origin`.

## 4. Enable GitHub Pages

In your repository, open **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**. Select **main** and **/ (root)**, then save. After GitHub publishes the site, visit:

`https://YOUR-USERNAME.github.io/gather/`

For a repository named `YOUR-USERNAME.github.io`, the URL is `https://YOUR-USERNAME.github.io/`. Add the relevant host to Firebase's authorized domains as described above.

## How it works

Each browser gets an anonymous Firebase identity. Names, availability and votes belong to that identity within an event. The planner covers four weeks starting on the event creation date in the creator's local calendar. Choose 30-, 15-, or 5-minute intervals to mark availability; smaller intervals let you select times such as 7:20. Larger cells mark the full interval, and a partially selected cell is outlined with dashes. Slots represent the displayed local clock time, so participants in different time zones should agree on a time zone beforehand. The winning time has the most available people; ties are resolved chronologically. Venues are sorted by votes, then by Firestore's server creation time and ID. A person may vote for up to 50 venues. Existing hourly availability is preserved as hour-long blocks. After updating a deployed site, everyone should refresh so all participants use the new availability format.
