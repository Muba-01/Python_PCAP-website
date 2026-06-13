# Spec: Reconstruct and Fix Python Code Indentation in PCAP Questions

## 1. Problem Statement
The quiz questions currently display flat, unindented Python code snippets (e.g. `def ham ():\nprint( "Hello World" )` instead of indented blocks). This makes code snippets hard to read and syntactically incorrect. The source PDF `PCAP_QNS.pdf` does not contain leading spaces in its text stream for indented lines, but the characters are visually positioned using coordinates (`x0`).

## 2. Goals
- Reconstruct the visual indentation of all code snippets in `src/data/questions.json` using their PDF character layout coordinates (`x0`).
- Verify and review all reconstructed snippets using 4 parallel subagents.
- Ensure the final `src/data/questions.json` has exactly 253 questions and is valid JSON.

## 3. Architecture & Design
We split the process into a multi-step pipeline:

1. **Split**: Write a Python script to split `src/data/questions.json` into 4 chunk files:
   - `src/data/questions_chunk_1.json` (q-1 to q-63)
   - `src/data/questions_chunk_2.json` (q-64 to q-126)
   - `src/data/questions_chunk_3.json` (q-127 to q-189)
   - `src/data/questions_chunk_4.json` (q-190 to q-253)

2. **Auto-Indent**: Write a Python script `scripts/reconstruct_indentation.py` that parses `PCAP_QNS.pdf` and extracts character positions. For each question in a chunk, it locates the corresponding lines in the PDF, computes the minimum `x0` coordinate (block baseline), and indents lines by `spaces = round((x0 - min_x0) / 4.14)`.

3. **Verify (Parallel Subagents)**: Spawn 4 subagents to run the script on their respective chunks, inspect the changes, and fix any edge cases or anomalies.

4. **Merge**: Combine the 4 chunks back into `src/data/questions.json` and delete the temporary files.

## 4. Verification Plan
- Verify that the merged `questions.json` matches exactly 253 questions.
- Run `npm run build` to ensure no syntax/runtime issues.
- Start dev server and review the indentation in the browser.
