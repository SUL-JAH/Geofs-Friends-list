# Geofs-Friends-list# GeoFS FriendList (iPad & Desktop)

A lightweight userscript for [GeoFS](https://geo-fs.com) that lets you save your friends' callsigns and see when they are online—designed to work on both **iPad Safari (Userscripts)** and **Desktop browsers**.

**Author:** Sulayman Jahangir

---

## Features

- **Cross-Platform UI:** Places a **FRIENDS** button directly on the bottom GeoFS toolbar so it works on mobile/tablet layouts (iPad Safari) as well as desktop.
- **Live Online Indicator:** The **FRIENDS** button turns **green** automatically whenever at least one saved friend is currently flying, and displays individual green/gray status dots in the pop-up list.
- **Auto-Refresh:** Scans active multiplayer pilots every 15 seconds.
- **Safe Typing:** Blocks GeoFS keyboard shortcuts while typing a friend's callsign so your aircraft controls won't accidentally trigger.
- **Local Storage:** Saves your friend list directly in your browser's `localStorage` so it persists between flights.

---

## Installation

### iPad / iPhone (Safari)
1. Install the **Userscripts** app from the App Store and enable it in **Settings > Safari > Extensions**.
2. Open [GeoFS](https://geo-fs.com/geofs.php) in Safari, tap the **`</>`** extension icon in the address bar, and open the editor.
3. Tap **`+`** to create a new JS script, paste the code from `GeoFS-FriendList.user.js`, and tap **Save**.
4. Refresh the GeoFS tab.

### Desktop (Chrome, Edge, Firefox)
1. Install a userscript manager extension such as **Tampermonkey** or **Violentmonkey** (enable **Developer Mode** in your browser's extensions settings if required).
2. Create a new script in your userscript dashboard, paste the contents of `GeoFS-FriendList.user.js`, and save (`Ctrl + S` / `Cmd + S`).
3. Open or refresh [GeoFS](https://geo-fs.com/geofs.php).

---

## How to Use

1. Tap or click the **`FRIENDS`** button on the bottom toolbar of GeoFS.
2. Enter your friend's **exact in-game callsign** (capitalization must match) and click **Add**.
3. Watch the button color:
   - **Dark / Default:** None of your saved friends are currently online.
   - **Green:** At least one friend on your list is currently online.
4. Click **Remove** next to any name to delete them from your list.

---

## Notes & Limitations

- **Case-Sensitive Callsigns:** Callsigns are matched exactly as typed. If a friend changes their callsign in GeoFS, remove the old entry and add their new name.
- **Multiplayer Required:** Make sure Multiplayer is enabled in GeoFS settings so the script can read active pilots.

---

## License

Created by **Sulayman Jahangir**. Feel free to use, modify, and share.
