---
route: /login
title: Sign In
auth: public
---

{% include navbar %}

# Sign In

Welcome back. Enter your credentials to continue.

```@form
action: POST /api/auth/login
fields:
  - name: email
    type: email
    label: Email
    placeholder: you@example.com
    required: true
  - name: password
    type: password
    label: Password
    required: true
submit: Sign In
on_success: set-token + redirect:/dashboard
on_error: show:error
```

---

Don't have an account? [Sign up](/signup)

{% include footer %}
