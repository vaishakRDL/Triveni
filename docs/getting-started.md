# Getting Started

[← Back to index](README.md)

This guide explains how to open the application, sign in, find your way around and sign out.

## 1. Accessing the application

The application runs in a web browser (Google Chrome or Microsoft Edge recommended). There is nothing to install.

| Application | Address pattern | Used by |
|---|---|---|
| Office application | `http://<company-server>/Triveni` | Everyone working in the office |
| Operator application | `http://<company-server>/Operator` | Machine operators, on the machine tablet/PC |

Your IT administrator will give you the exact server address. Bookmark it.

You also need a **user account** (email address + password). Accounts are created by an administrator in **Users** – you cannot register yourself. See [Users and Roles](modules/users-and-roles.md).

## 2. Signing in

![Login screen](images/login.png)

| # | Element | What to do |
|---|---|---|
| 1 | **Email** | Type the email address of your account. |
| 2 | **Password** | Type your password. Click the eye icon to show/hide what you typed. |
| 3 | **Remember Me** | Ticked (default): you stay signed in even after closing the browser. Unticked: you are signed out when the browser tab is closed – use this on shared computers. |
| 4 | **Forgot Password?** | Opens the password-reset dialog (see below). |
| 5 | **Sign In** | Signs you in. |

**Steps**

1. Open the office application address in your browser.
2. Enter your **Email** and **Password**.
3. Click **Sign In**.
4. You are taken to the first module your role is allowed to see – normally the **Dashboard**. (If your role has no dashboard access, you land on Production Plans, Machine Planning, Masters, Configuration, Reports, Coil Consumption or Users, in that order of preference.)

**Messages you might see**

| Message | Meaning / what to do |
|---|---|
| *Email is required* / *Please enter a valid email address* | Check the email field. |
| *Password is required* | Enter your password. |
| *Invalid email or password* | The email or password is wrong. Check Caps Lock and try again, or use **Forgot Password?**. |
| *This account is not active* | Your account has been deactivated (or locked). Ask an administrator to activate it. |
| *Too many login attempts, please try again later* | Too many sign-in attempts were made in a short time. Wait about 15 minutes and try again. |

There is also a sun/moon icon in the top-right corner of the login page to switch between light and dark theme.

## 3. Forgot password

![Forgot password dialog](images/forgot-password.png)

1. On the login screen click **Forgot Password?**.
2. Enter your account email and submit.
3. The application always answers *"If an account exists for that email, a password reset link has been sent."* (it never reveals whether an email is registered).
4. Open the email and click the link. **The link expires after 30 minutes and works only once.**
5. On the **Reset Password** page enter a **New Password** (at least 8 characters) and **Confirm New Password**, then save.
6. Return to the login page and sign in with the new password.

> If your company has no email server configured, the dialog shows the reset link directly with an **Open Reset Link** button instead of sending an email.
>
> An administrator can also send you a reset link from **Users** (see [Users and Roles](modules/users-and-roles.md)).

## 4. The main screen layout

After signing in you see the main layout. Every module uses the same frame.

![Dashboard with header and sidebar](images/dashboard.png)

| Area | Description |
|---|---|
| **Header (top bar)** | Shows *Triveni Steel \| <current page>*, the *System Online* indicator, the current time, and your name and role. Click your avatar (initials) to open the user menu. |
| **Sidebar (left)** | The main menu, grouped into **OPERATIONS**, **QUALITY & FG STOCK**, **ANALYTICS** and **ADMINISTRATION**. The small arrow at the top collapses the sidebar to icons only, giving more room to the page. On a phone-sized screen the sidebar is hidden and opened with the menu (☰) button. |
| **Page area** | The selected module. |
| **Footer** | Copyright line, *System Operational* status and the application version. |

### Sidebar menu

| Group | Menu item | Opens | Permission needed |
|---|---|---|---|
| OPERATIONS | **Dashboard** | Production Floor – live machine status | dashboard.view |
| | **Production Plans** | Production Orders list and Upload | production_plan.view |
| | **Machine Planning** | Plan by date / machine / shift | planning.view |
| QUALITY & FG STOCK | **Quality** | Inspection queue, Observations, All Inspections, CAPA | quality.view |
| | **FG Stock** | Finished-goods Stock, Ledger, Transactions, Holds (formerly called *Inventory*) | inventory.view |
| ANALYTICS | **Reports** | Production Report and Machine Run Time & Downtime report | report.view |
| | **Coil Consumption** | Raw-material coil stock, consumption and FG traceability | coil.view |
| ADMINISTRATION | **Users** | User accounts (and Roles & Permissions) | user.manage |
| | **Masters** | Customers, Items, Machines, mappings, inspection plans, report templates | master_data.view |
| | **Configuration** | Shifts, downtime reasons, checklists, defects, warehouses, system | downtime.view |

**You only see the menu items your role allows.** If a module described in this guide is missing from your sidebar, your role does not include it – see [Roles & Permissions](user-roles/roles-and-permissions.md).

## 5. User menu, theme and logout

![User menu](images/header-user-menu.png)

Click your avatar (initials, top-right) to open the user menu:

| # | Element | Description |
|---|---|---|
| – | Name and role | Shows who is signed in. |
| 1 | **Theme** | Choose light (sun) or dark (moon) appearance. The choice is remembered on this computer. |
| 2 | **Logout** | Signs you out and returns to the login page. |

There is no self-service profile page: your name, email and role are maintained by an administrator in **Users**. To change your password, use **Forgot Password?** on the login page.

> **Always log out** on shared computers, especially if you signed in with *Remember Me* ticked.

## 6. Common screen controls

These controls behave the same way throughout the application:

| Control | How it works |
|---|---|
| **Search box** | Filters the list as you type (some lists wait a moment after you stop typing). |
| **Filter dropdowns / date fields** | Narrow the list. Some filters apply immediately; a few screens need a button: **Load** on Machine Planning, **View** on Reports and Coil Consumption. Clicking View again with the same filters reloads the latest figures. |
| **Clickable summary cards** | On several pages (e.g. Production Orders, Observations) the coloured cards at the top act as quick filters – click one to show only those records. |
| **Tables** | Scroll inside the table; the header row stays visible. Use **Rows per page** and the ◀ ▶ arrows at the bottom to page through long lists. Click a sortable column header to sort. |
| **Status badges** | Coloured labels: green = good/complete, amber = needs attention, red = problem, grey/blue = neutral/in progress. |
| **Icon buttons** | Hover over an icon to see its name (e.g. *Edit*, *Delete*, *Deactivate*, *View order*). |
| **Dialogs (pop-ups)** | Forms open in a dialog. Required fields are marked with `*`. The main button stays disabled until the required fields are filled. |

## 7. Triveni AI Assistant

The round ✦ button at the bottom-right of every page opens the **Triveni AI Assistant**. Type a question in plain English (or tap one of the suggested questions, grouped by Machines, Downtime, Planning, Production, Quality, Inventory, Reports and *About this app*) and it answers from the live plant data your role is allowed to see – for example *Which machines are running?*. Press **Enter** to send, **Shift + Enter** for a new line. The 💡 button shows or hides the suggestions, and the **Clear** button starts a new conversation. On the Dashboard it greets you once per session.

## 8. Operator application – signing in

The operator application has its own login page (Email and Password) at the `/Operator` address. It is meant to stay signed in on the machine tablet for the whole shift. See the [Operator App guide](modules/operator-app.md).

![Operator login](images/op-login.png)
