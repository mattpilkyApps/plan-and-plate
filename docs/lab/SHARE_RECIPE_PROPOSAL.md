# Share a link into Plan & Plate

This is a proposal, not a shipped feature.

## First version: Android Chrome
- Keep the existing installable web app. Register a Web Share Target in the
  manifest for URL, title and plain text; Chrome requires the app to be installed.
- Let the action open a reviewable import screen. Some senders put the URL in
  the shared text field. Handle this as data; don't auto-save or link back out.
- Try publisher Recipe structured data first. It usually avoids navigation,
  photos and ads. Display source title, yield, ingredients and method in the
  existing editor. Ask for a serving count when the source gives a range or a
  batch size instead of number of diners.
- A small server-side fetch is needed for many sites. Start with a short list
  of tested publishers, reject redirects to unapproved hosts or nonpublic
  networks, limit request time and response size, and do not store or log full
  shared text or private links. No paywall bypass. If a site can't be read,
  keep its link and offer Paste Recipe. The fallback must work offline too.
- Check with an actual installed Chrome app on Android, sharing from Chrome
  and from a messaging app. Test links in the URL and text fields, cancel,
  blocked source, duplicate shares, different yields and no automatic save.

## iPhone
The WebKit Web Share Target issue is still open. Keep Paste Link as a first
fallback; a proper Plan & Plate option in the iOS Share sheet would use a
native Share Extension in an app wrapper. Do not start a native rewrite for
this alone.

References: [Chrome Web Share Target](https://developer.chrome.com/docs/capabilities/web-apis/web-share-target),
[WebKit support tracker](https://bugs.webkit.org/show_bug.cgi?id=194593),
[Apple app extensions](https://developer.apple.com/documentation/technologyoverviews/app-extensions).
