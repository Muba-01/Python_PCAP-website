# PCAP Question Code Indentation Fix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the indentation of all code snippets in the quiz questions by extracting visual positions from the PDF source material using parallel subagents.

**Architecture:** Split the questions dataset into 4 chunks, process each chunk in parallel by running a coordinates-based auto-indentation script and reviewing the results with a subagent, then merge the chunks back together and verify.

**Tech Stack:** Python, `pdfplumber`, JavaScript, React, Vite

---

### Task 1: Question Splitter Script

**Files:**
- Create: `scripts/split_questions.py`
- Test: Run script and verify output files exist.

- [ ] **Step 1: Write the splitter script**

Create `scripts/split_questions.py` with the following content:
```python
import json
import math
import os

def split():
    json_path = "src/data/questions.json"
    if not os.path.exists(json_path):
        print(f"Error: {json_path} not found.")
        return
        
    with open(json_path, "r", encoding="utf-8") as f:
        questions = json.load(f)
    
    total = len(questions)
    chunk_size = math.ceil(total / 4)
    
    for i in range(4):
        start = i * chunk_size
        end = min((i + 1) * chunk_size, total)
        chunk = questions[start:end]
        
        out_path = f"src/data/questions_chunk_{i+1}.json"
        with open(out_path, "w", encoding="utf-8") as f_out:
            json.dump(chunk, f_out, indent=2, ensure_ascii=False)
            
    print(f"Successfully split {total} questions into 4 chunks.")

if __name__ == "__main__":
    split()
```

- [ ] **Step 2: Run the script to verify chunk creation**

Run: `python scripts/split_questions.py`
Expected output: `Successfully split 253 questions into 4 chunks.`
Verify files `src/data/questions_chunk_1.json`, `src/data/questions_chunk_2.json`, `src/data/questions_chunk_3.json`, and `src/data/questions_chunk_4.json` are created and contain valid JSON.

- [ ] **Step 3: Commit**

```bash
git add scripts/split_questions.py
git commit -m "feat: add questions splitter script"
```

---

### Task 2: Reconstruct Indentation Script

**Files:**
- Create: `scripts/reconstruct_indentation.py`
- Test: Run on chunk 1 and verify code snippets have indentation.

- [ ] **Step 1: Write the indentation reconstruction script**

Create `scripts/reconstruct_indentation.py` with the following content:
```python
import pdfplumber
import json
import os
import sys
import re

def build_pdf_lines_map():
    pdf_path = "PCAP_QNS.pdf"
    if not os.path.exists(pdf_path):
        print(f"Error: {pdf_path} not found.")
        sys.exit(1)
        
    print("Parsing PDF coordinates...")
    pdf_lines = []
    with pdfplumber.open(pdf_path) as pdf:
        for page_num in range(92, len(pdf.pages)):
            page = pdf.pages[page_num]
            words = page.extract_words()
            lines_dict = {}
            for w in words:
                top = round(w['top'], 1)
                if top not in lines_dict:
                    lines_dict[top] = []
                lines_dict[top].append(w)
            
            for top in sorted(lines_dict.keys()):
                line_words = sorted(lines_dict[top], key=lambda x: x['x0'])
                line_text = " ".join([w['text'] for w in line_words])
                x0 = line_words[0]['x0']
                pdf_lines.append({"text": line_text.strip(), "x0": x0})
    return pdf_lines

def clean_for_match(text):
    return re.sub(r'[^a-zA-Z0-9]', '', text).strip()

def process_chunk(chunk_id):
    chunk_path = f"src/data/questions_chunk_{chunk_id}.json"
    if not os.path.exists(chunk_path):
        print(f"Error: {chunk_path} not found.")
        sys.exit(1)
        
    with open(chunk_path, "r", encoding="utf-8") as f:
        questions = json.load(f)
        
    pdf_lines = build_pdf_lines_map()
    
    # Create lookup map
    pdf_lookup = {}
    for idx, pl in enumerate(pdf_lines):
        cleaned = clean_for_match(pl["text"])
        if cleaned:
            if cleaned not in pdf_lookup:
                pdf_lookup[cleaned] = []
            pdf_lookup[cleaned].append((idx, pl["x0"]))
            
    print(f"Processing chunk {chunk_id}...")
    
    for q in questions:
        snippet = q.get("codeSnippet", "")
        if not snippet:
            continue
            
        lines = snippet.split('\n')
        new_lines = []
        line_coords = []
        
        for line in lines:
            stripped = line.strip()
            if not stripped:
                line_coords.append((None, ""))
                continue
                
            cleaned = clean_for_match(stripped)
            matches = pdf_lookup.get(cleaned, [])
            if matches:
                x0 = matches[0][1]
                line_coords.append((x0, line))
            else:
                line_coords.append((None, line))
                
        valid_x0s = [x0 for x0, _ in line_coords if x0 is not None]
        if valid_x0s:
            baseline = min(valid_x0s)
            for x0, line in line_coords:
                if x0 is not None:
                    diff = x0 - baseline
                    spaces = int(round(diff / 4.14)) if diff > 0 else 0
                    new_lines.append(" " * spaces + line.strip())
                else:
                    new_lines.append(line)
            q["codeSnippet"] = "\n".join(new_lines)
            
    with open(chunk_path, "w", encoding="utf-8") as f:
        json.dump(questions, f, indent=2, ensure_ascii=False)
        
    print(f"Finished processing chunk {chunk_id}.")

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python reconstruct_indentation.py <chunk_id>")
        sys.exit(1)
    process_chunk(sys.argv[1])
```

- [ ] **Step 2: Run on Chunk 1 to verify execution**

Run: `python scripts/reconstruct_indentation.py 1`
Expected output: `Finished processing chunk 1.`
Check `src/data/questions_chunk_1.json` and verify code snippets have indentation.

- [ ] **Step 3: Commit**

```bash
git add scripts/reconstruct_indentation.py
git commit -m "feat: add indentation reconstruction script"
```

---

### Task 3: Parallel Review & Polish (Subagent Dispatch)

**Files:**
- Modify: `src/data/questions_chunk_1.json`, `src/data/questions_chunk_2.json`, `src/data/questions_chunk_3.json`, `src/data/questions_chunk_4.json`

- [ ] **Step 1: Dispatch Agent 1**
Spawn a subagent to run `python scripts/reconstruct_indentation.py 1`, then review and fix any edge cases or anomalies in `src/data/questions_chunk_1.json`. Save and stage the file.

- [ ] **Step 2: Dispatch Agent 2**
Spawn a subagent to run `python scripts/reconstruct_indentation.py 2`, then review and fix any edge cases or anomalies in `src/data/questions_chunk_2.json`. Save and stage the file.

- [ ] **Step 3: Dispatch Agent 3**
Spawn a subagent to run `python scripts/reconstruct_indentation.py 3`, then review and fix any edge cases or anomalies in `src/data/questions_chunk_3.json`. Save and stage the file.

- [ ] **Step 4: Dispatch Agent 4**
Spawn a subagent to run `python scripts/reconstruct_indentation.py 4`, then review and fix any edge cases or anomalies in `src/data/questions_chunk_4.json`. Save and stage the file.

- [ ] **Step 5: Commit chunk updates**

```bash
git commit -m "style: fix indentation on all 4 chunks"
```

---

### Task 4: Merge & Cleanup

**Files:**
- Create: `scripts/merge_questions.py`
- Modify: `src/data/questions.json`
- Delete: Chunk JSON files

- [ ] **Step 1: Write the merge script**

Create `scripts/merge_questions.py` with the following content:
```python
import json
import os

def merge():
    merged = []
    for i in range(4):
        chunk_path = f"src/data/questions_chunk_{i+1}.json"
        with open(chunk_path, "r", encoding="utf-8") as f:
            chunk = json.load(f)
            merged.extend(chunk)
            
    assert len(merged) == 253, f"Expected 253 questions, but got {len(merged)}"
    
    out_path = "src/data/questions.json"
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(merged, f, indent=2, ensure_ascii=False)
        
    print("Successfully merged 4 chunks back into questions.json.")
    
    # Cleanup chunk files
    for i in range(4):
        try:
            os.remove(f"src/data/questions_chunk_{i+1}.json")
        except FileNotFoundError:
            pass
    print("Cleaned up chunk files.")

if __name__ == "__main__":
    merge()
```

- [ ] **Step 2: Run the merge script**

Run: `python scripts/merge_questions.py`
Expected output: `Successfully merged 4 chunks back into questions.json.` and `Cleaned up chunk files.`

- [ ] **Step 3: Commit changes**

```bash
git add src/data/questions.json scripts/merge_questions.py
git commit -m "feat: merge indented chunks back into main questions database"
```

---

### Task 5: App Verification

**Files:**
- Modify: None (testing phase)

- [ ] **Step 1: Build check**

Run: `npm run build`
Expected: Successful build.

- [ ] **Step 2: Run dev server and inspect**

Run: `npm run dev` and view website in browser. Check the indentation of questions containing code snippets (e.g. OOP classes, loops, function definitions).
