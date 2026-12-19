# Users and Roles & Permissions

[← Back to index](../README.md)

## 1. Purpose

Administrators create the accounts people use to sign in, assign each account a **role**, and decide **what each role can do** through permissions. A permission change applies immediately to everyone with that role.

## 2. How to access

- **Users:** Sidebar → **ADMINISTRATION → Users** (permission *user.manage*).
- **Roles & Permissions:** the **Roles & Permissions** button on the Users page (permission *role.manage*).

---

## 3. Users

![Users](../images/users.png)

*Manage application accounts, roles, and access.*

**Filters:** **Search** (name or email) and **Status** (All Statuses / Active / Inactive / Locked).

**Columns:** Name (with email), Role, Status, Last Login, actions.

### 3.1 Create a user

1. Click **New User**.
2. Fill in:

| Field | Required | Rules |
|---|---|---|
| **Full Name** | Yes | |
| **Email** | Yes | Used to sign in. Must be unique. **Cannot be changed** once the account is created. |
| **Password** | Yes (new user) | Minimum 8 characters. |
| **Role** | Yes | Any active role except Super Administrator. |

3. Click **Create User**. Give the person their email and initial password; they can change it later with **Forgot Password?**.

### 3.2 Edit, deactivate, reset password

| Action | How | Notes |
|---|---|---|
| **Edit** | ✏ icon | Change name or role (not email). |
| **Deactivate / Activate** | ⊘ / ✓ icon → confirm | A deactivated user *will no longer be able to sign in until reactivated*. You cannot deactivate your own account. |
| **Send Password Reset Link** | lock-reset icon → **Reset Password** dialog → **Send Link** | Emails the user a one-time link valid for 30 minutes. |

Errors: *A user with email "…" already exists*, *The Super Administrator role cannot be assigned here.*, *You cannot deactivate your own account*.

---

## 4. Roles & Permissions

![Roles & Permissions](../images/roles.png)

*Define what each role can access - changes apply to everyone with that role automatically.*

**Columns:** Role (name and code), Description, Permissions (*n assigned*), Users (how many accounts use it), Status. Row icons: ✏ Edit, **Manage Permissions**, ⊘ Deactivate.

### 4.1 Create a role

1. Click **New Role**.
2. **Role Code** – uppercase letters, numbers and underscores only (e.g. `QUALITY_LEAD`); cannot be changed later. **Role Name**, **Description**.
3. Click **Create Role**.
4. Click **Manage Permissions** on the new role, tick the permissions it needs, and save.

### 4.2 Change a role's permissions

1. Click **Manage Permissions** on the role.
2. Tick or untick permissions (grouped by module; the *inventory* permissions are grouped under **FG Stock**, and each shows a short description).

![Role permissions](../images/roles-permissions.png)
3. Save. Users with that role get the change automatically (the next time their session refreshes).

### 4.3 Protected roles

- **Administrator** (and **Super Administrator**) cannot be deactivated, and their permissions cannot be changed.
- A deactivated role is no longer selectable when creating or editing a user.

See [Roles & Permissions](../user-roles/roles-and-permissions.md) for what every permission allows.
