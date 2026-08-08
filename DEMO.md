# StudyBuddy AI — Demo Script

A short walkthrough for showing StudyBuddy AI end to end. Have MySQL, the Python
service, Spring Boot, and the React dev server all running first (see the root
README for exact commands).

1. **Sign up** for a new account and log in.
2. **Create a subject** — e.g. "Java Basics".
3. **Upload a PDF of real notes** (2–3 paragraphs on a topic like OOP concepts is
   plenty). This demos better than pasting text: it shows the extraction step
   pulling clean, paragraph-broken text out of a real document, not just an
   empty textarea being typed into.
   - Choose the PDF file in the "Add notes" panel.
   - Watch the "Reading your file…" spinner, then the green
     "Extracted N characters… about M chunks" banner.
   - Point out that nothing has been saved yet — the extracted text is sitting
     in the textarea for review, exactly like pasted text would be.
   - Click **Upload**. The chunk list on the right fills in.
4. **Ask a question** whose answer is in the uploaded notes, but phrase it
   differently from the source text (e.g. if the notes say "a subclass acquires
   the properties of its parent," ask "what does inheritance mean?"). The
   answer comes back grounded in the uploaded notes, and the retrieved source
   chunks are visible under "Sources" — this is the semantic-search payoff:
   the match works despite barely any words in common.
5. **Show chat history** — the question and answer persist for the subject.
6. **(Optional) Show the failure-mode story** — stop the Python service, try
   asking a question or uploading notes, and show the clear 502 error message
   instead of a stack trace or a silent hang. Restart Python and show it
   recovering.
