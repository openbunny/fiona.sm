# LinkedIn posts

A LinkedIn post announces one published article on fiona.sm. It reads as the
article's abstract, under the prose rules in `AGENTS.md` §12, and the owner
publishes it. An agent drafts one post, without variants, and contacts no
service.

## Structure

The parts appear in this order, with one blank line between them and none
between bullets:

1. The article's title, alone on the first line.
2. An introduction of two or three sentences: the subject or the event behind
   the article, then what the article does with it.
3. Four to six bullets, one finding each.
4. The article's full URL, alone on its line. LinkedIn shortens the link and
   adds the preview card.
5. Three to five hashtags on one line.

```text
<Article title>

<Subject or event. What the article describes, separates or measures.>

* <Label>: <finding, with its number or condition>. <Its limit or consequence.>
* <Label>: <finding>.

https://fiona.sm/blog/<slug>

#<Topic> #<Topic> #<Topic>
```

The whole post is 130 to 240 words.

## Bullets

- Start each with `*` and a space. LinkedIn shows Markdown as typed, so use no
  other markup.
- Open with a label of a few words and a colon. The label names the topic or
  states the finding: "Key agreement is not authentication:".
- Follow it with one to three full sentences that carry the measurement, name or
  distinction.
- State the limit of a result beside the result. A negative result or an open
  question is a finding and can have its own bullet.

## Tone

- Write for engineers who know the field, and keep the exact technical terms.
- Use declarative sentences. Leave out hooks, questions to the reader, calls to
  action, praise of the article, exclamation marks and emoji.
- Call the article "the post". Use "I", "me" and "my" only for the owner's own
  systems and choices.

## Casing

Use sentence case for the title, the introduction, each label and each sentence,
and write every name as its owner does: MacBook, OpenSSH, GitHub, ML-DSA-87.
Literals such as `X25519MLKEM768` keep their exact form. Hashtags use capitals
at word boundaries: `#PostQuantum`, `#OpenPGP`.

## Claims

- Take every claim from the text of the published article, with its number,
  scope and conditions. A fact the article lacks stays out, even if it is true.
- Leave out a passage that is known to be wrong or that describes unreleased
  work as finished, and tell the owner which one.
- Quote a source only where the article quotes it.

## Hashtags

Name the article's subjects, broad or specific. Add none for reach, such as
`#Tech`, and tag no person or company.

## Done when

- The article's URL returns `200`.
- Each number and name in the draft matches the live article.
- The structure, length and casing follow this document.
- The owner has the text and a note of anything left out.
