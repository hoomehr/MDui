---
route: /dashboard
title: Dashboard
auth: token
data:
  stats: GET /api/dashboard/stats
---

{% include navbar %}

# Dashboard

Welcome to your dashboard.

```@alert
variant: info
message: This page requires authentication. The auth: token setting in frontmatter ensures only users with a valid JWT can access it.
```

---

## Quick Actions

```@button
label: Edit Profile
href: /profile
```

```@button
label: View Reports
href: /reports
variant: outline
```

```@button
label: Delete Account
action: /api/account/delete
variant: danger
confirm: Are you sure you want to delete your account? This cannot be undone.
on_success: redirect:/
on_error: show:error
```

---

## Contact Support

```@form
action: POST /api/support/ticket
fields:
  - name: subject
    type: text
    label: Subject
    required: true
  - name: priority
    type: select
    label: Priority
    options:
      - Low
      - Medium
      - High
      - Urgent
  - name: description
    type: textarea
    label: Description
    placeholder: Describe your issue...
    required: true
submit: Submit Ticket
on_success: reset-form + show:toast("Ticket submitted!")
on_error: show:error
```

{% include footer %}
