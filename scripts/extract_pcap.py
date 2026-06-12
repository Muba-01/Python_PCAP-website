import pdfplumber
import re
import json
import os

def extract_questions():
    pdf_path = 'PCAP_QNS.pdf'
    if not os.path.exists(pdf_path):
        print(f"Error: {pdf_path} not found.")
        return

    print("Opening PDF...")
    with pdfplumber.open(pdf_path) as pdf:
        print(f"Total pages: {len(pdf.pages)}")
        
        # Extract text from second half (index 92 to 227)
        second_half_text = ""
        for i in range(92, len(pdf.pages)):
            text = pdf.pages[i].extract_text()
            if text:
                second_half_text += text + "\n"

    # Split text by "Question >>>"
    splits = re.split(r'Question\s*>>>', second_half_text)
    print(f"Total splits found: {len(splits)}")

    # We map start index to blocks
    # Split index map based on when the block headers appear
    # From our earlier find_blocks run:
    # Split 0 -> Block 1
    # Split 34 -> Block 2
    # Split 62 -> Block 3
    # Split 99 -> Block 4
    # Split 145 -> Block 5
    # Split 189 -> Block 6
    blocks_meta = [
        {"name": "Modules and Packages", "start": 0},
        {"name": "Exceptions", "start": 34},
        {"name": "Strings", "start": 62},
        {"name": "Object-Oriented Programming", "start": 99},
        {"name": "Miscellaneous", "start": 145},
        {"name": "Bonus questions", "start": 189}
    ]

    def get_block_name(idx):
        active_block = "Modules and Packages"
        for b in blocks_meta:
            if idx >= b["start"]:
                active_block = b["name"]
        return active_block

    questions = []

    for idx, split_text in enumerate(splits):
        block_name = get_block_name(idx)
        
        # 1. Separate Explanation
        exp_parts = re.split(r'Explanation\s*:', split_text, flags=re.IGNORECASE)
        main_part = exp_parts[0]
        explanation = exp_parts[1].strip() if len(exp_parts) > 1 else ""
        
        # Clean lines
        lines = [line.rstrip() for line in main_part.split('\n')]
        
        # 2. Extract Options
        # Options start with ( ), (X), [ ], [X]
        option_lines_indices = []
        for i, line in enumerate(lines):
            stripped = line.strip()
            if stripped.startswith('( )') or stripped.startswith('(X)') or stripped.startswith('[ ]') or stripped.startswith('[X]'):
                option_lines_indices.append(i)
        
        options = []
        question_lines = []
        code_lines = []
        
        if option_lines_indices:
            # Lines before the first option are the question + code snippet
            first_opt_idx = option_lines_indices[0]
            qc_lines = lines[:first_opt_idx]
            
            # Parse the options
            for i in range(len(option_lines_indices)):
                curr_idx = option_lines_indices[i]
                next_idx = option_lines_indices[i+1] if i+1 < len(option_lines_indices) else len(lines)
                
                opt_line = lines[curr_idx].strip()
                # Correct option check
                is_correct = opt_line.startswith('(X)') or opt_line.startswith('[X]')
                
                # Get option text (strip marker)
                opt_text = opt_line[3:].strip()
                # Append any continuation lines before the next option
                continuation = []
                for j in range(curr_idx + 1, next_idx):
                    continuation.append(lines[j].strip())
                if continuation:
                    opt_text += " " + " ".join(continuation)
                
                # Double clean spaces
                opt_text = re.sub(r'\s+', ' ', opt_text).strip()
                
                options.append({
                    "id": chr(65 + len(options)), # A, B, C...
                    "text": opt_text,
                    "isCorrect": is_correct
                })
        else:
            # No options found? (Should not happen normally, but fallback)
            qc_lines = lines

        # 3. Parse Question + Code from qc_lines
        # Strip Exam Block headers
        cleaned_qc_lines = []
        skip_header = True
        for line in qc_lines:
            stripped = line.strip()
            # If we are skipping header, look for when the question text actually starts
            if skip_header:
                # Headers usually contain metadata:
                # - Exam block #X: ...
                # - Objectives covered...
                # - *
                # - ideas: ...
                # We skip these lines
                if (stripped.startswith('Exam block') or
                    stripped.startswith('(12%)') or
                    stripped.startswith('(14%)') or
                    stripped.startswith('(18%)') or
                    stripped.startswith('(34%)') or
                    stripped.startswith('(22%)') or
                    stripped.startswith('Objectives') or
                    stripped.startswith('*') or
                    stripped.startswith('ideas:') or
                    stripped == ''):
                    continue
                else:
                    skip_header = False
            cleaned_qc_lines.append(line)
            
        # Separate question title and code snippet
        qc_joined = "\n".join(cleaned_qc_lines)
        
        # Code block starts if we see standard code syntax
        # Let's split by lines and search for first code line
        in_code = False
        final_q_lines = []
        final_c_lines = []
        
        for line in cleaned_qc_lines:
            stripped = line.strip()
            if not in_code:
                # Trigger code detection
                if (stripped.startswith('#') or 
                    stripped.startswith('class ') or 
                    stripped.startswith('def ') or 
                    stripped.startswith('try:') or 
                    stripped.startswith('import ') or 
                    stripped.startswith('from ') or
                    stripped.startswith('print(') or
                    stripped.startswith('x = ') or
                    stripped.startswith('y = ') or
                    stripped.startswith('a, b = ') or
                    stripped.startswith('spam = ') or
                    stripped.startswith('tel = ') or
                    stripped.startswith('my_list = ') or
                    re.match(r'^\d+\s*\|', stripped) or
                    stripped.startswith('>>>') or
                    (stripped.startswith('package/') and block_name == "Modules and Packages") or
                    (len(final_q_lines) > 0 and stripped.startswith('    ') and (final_q_lines[-1].strip().endswith(':') or final_q_lines[-1].strip().endswith('?')))):
                    in_code = True
            
            if in_code:
                final_c_lines.append(line)
            else:
                final_q_lines.append(line)
                
        # Clean question text
        question_text = " ".join([l.strip() for l in final_q_lines if l.strip()])
        question_text = re.sub(r'\s+', ' ', question_text).strip()
        
        # Clean code snippet
        # If code snippet lines all start with spaces or line numbers, we can keep the formatting
        code_snippet = "\n".join(final_c_lines).strip()
        
        # Clean explanation
        explanation_cleaned = re.sub(r'\s+', ' ', explanation).strip()
        
        # Collect correct answer IDs
        correct_answer_ids = [opt["id"] for opt in options if opt["isCorrect"]]
        
        # Construct JSON Question
        questions.append({
            "id": f"q-{idx+1}",
            "block": block_name,
            "questionText": question_text,
            "codeSnippet": code_snippet,
            "options": [{"id": opt["id"], "text": opt["text"]} for opt in options],
            "correctAnswerIds": correct_answer_ids,
            "explanation": explanation_cleaned,
            "tags": [block_name] + (["OOP"] if block_name == "Object-Oriented Programming" else [])
        })

    # Output to file
    os.makedirs('src/data', exist_ok=True)
    out_path = 'src/data/questions.json'
    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump(questions, f, indent=2, ensure_ascii=False)
        
    print(f"Successfully extracted {len(questions)} questions.")
    oop_count = sum(1 for q in questions if "OOP" in q["tags"])
    print(f"OOP questions count: {oop_count}")

if __name__ == '__main__':
    extract_questions()
