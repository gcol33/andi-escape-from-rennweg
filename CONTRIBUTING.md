# Contributing to Andi's Farewell VN

Welcome! Pick a colleague, an inside joke or an especially unhelpful way out.

Save this as `scenes/lift_note.md`

~~~markdown
---
id: lift_note
bg: office_corridor.png
---

Someone taped a note to the lift.

---

**Out of order.** Again.

### Choices

- Take the stairs → stairs_0
- Go back → hallway
~~~

Add a choice such as `- Read the note → lift_note` under `### Choices` in a scene you can reach. Match capitals exactly. Each line with three dashes in the story starts a new page. A scene with no choices or actions ends the game.

Backgrounds live in `assets/bg/` and songs in `assets/music/`. Add ``music: default.mp3`` below the background to pick a song.

## Try it

Run `npm ci` once with Node.js 24, then `npm run dev`. Open the link it prints. Add `?scene=lift_note` to preview your scene. Save the file to reload.

Prefer the visual editor? Open `/editor/` on the local site. Click a scene or use **Import All** for your own Markdown. **Download** gives you a file to put in `scenes/`. **Save Scene** keeps a browser copy and can write to a folder you choose in supported browsers. Preview opens the version in the game. Save the Markdown into `scenes/` first.

## Check it

Run `npm run build`. Look for a filename and line number. For example, ``scenes/lift_note.md:14`` means line 14. An unknown target means the name after the arrow needs a matching id. A missing asset usually means a filename or capital letter differs. For a fit error, shorten the named button or heading. An unreachable scene needs a choice leading to it.

If you change a choice or add an ending, run `npm test` too. A route failure tells us which path needs another look. Include new pictures and music with your scene when you share it.
