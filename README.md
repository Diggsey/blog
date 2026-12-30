# Blog

Built with [Zola](https://www.getzola.org/) and deployed to GitHub Pages on every push to `main`.

## Writing

Add a Markdown file named `content/posts/YYYY-MM-DD_some-title.md`; the date comes from the filename:

```markdown
+++
title = "Some title"
description = "One-line summary."
+++

Post body.
```

A post with images is a folder, `content/posts/YYYY-MM-DD_some-title/`, with the text in `index.md` and the
images beside it.

Add `draft = true` to keep a post unpublished. Zola also evaluates template syntax in posts, so wrap any
literal `{{ ... }}` or `{% ... %}` (including in code blocks) in `{% raw %}` and `{% endraw %}`.

## Previewing

```
winget install getzola.zola
zola serve --drafts
```

## The turtle

The Wikipedia articles the home page's turtle plants are listed in `static/topics.js`, by article title.
Visitors who ask their system for reduced motion get no turtle, title typing or page flights.
