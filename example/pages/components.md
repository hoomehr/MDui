---
route: /components
title: Component Showcase
auth: public
---

{% include navbar %}

# Component Showcase

Every built-in MDUI component, demonstrated below.

---

## Buttons

```@button
label: Primary Button
href: #
```

```@button
label: Secondary
href: #
variant: secondary
```

```@button
label: Success
href: #
variant: success
```

```@button
label: Danger
href: #
variant: danger
```

```@button
label: Outline
href: #
variant: outline
```

---

## Cards

```@card
title: Simple Card
description: A basic card with a title and description.
```

```@card
title: Card with Link
description: This card has a link action at the bottom.
link: /about
```

---

## Forms

```@form
action: POST /api/demo
fields:
  - name: name
    type: text
    label: Full Name
  - name: email
    type: email
    label: Email Address
  - name: role
    type: select
    label: Role
    options:
      - Developer
      - Designer
      - Manager
  - name: bio
    type: textarea
    label: Bio
submit: Submit Form
```

---

## Tables

```@table { data: demoProducts }
columns:
  - field: name
    label: Product
  - field: price
    label: Price
  - field: stock
    label: In Stock
```

---

## Alerts

```@alert
variant: info
message: This is an informational alert.
```

```@alert
variant: success
message: Operation completed successfully!
```

```@alert
variant: warning
message: Please review your settings before continuing.
```

```@alert
variant: danger
message: Something went wrong. Please try again.
```

---

## Badges

```@badge
label: New
```

```@badge
label: Active
variant: success
```

```@badge
label: Deprecated
variant: danger
```

```@badge
label: Beta
variant: warning
```

---

## Navigation

```@nav
brand: Demo App
items:
  - label: Dashboard
    href: /dashboard
  - label: Settings
    href: /settings
  - label: Help
    href: /help
```

---

## Tabs

```@tabs
tabs:
  - label: Overview
    content: This is the overview tab content.
  - label: Details
    content: Here are the detailed specifications.
  - label: Reviews
    content: Customer reviews would appear here.
```

---

```@button
label: Back to Home
href: /
variant: outline
```

{% include footer %}
