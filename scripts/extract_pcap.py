import pdfplumber
import re
import json
import os

def is_code_start(line, block_name):
    stripped = line.strip()
    if not stripped:
        return False
        
    # Remove leading line numbers if present, e.g. "1 class Spam:" -> "class Spam:"
    # or "1 | class Spam:" -> "class Spam:"
    cleaned = re.sub(r'^\d+\s*\|?\s*', '', stripped).strip()
    
    # Common Python keywords that start a line of code
    code_start_keywords = [
        'def ', 'class ', 'import ', 'from ', 'try', 'except', 'finally', 
        'for ', 'while ', 'if ', 'print', 'raise ', 'return ', 'pass', 
        'assert ', 'global ', 'nonlocal ', 'del ', 'lambda '
    ]
    
    for kw in code_start_keywords:
        if cleaned.startswith(kw):
            return True
            
    # REPL style
    if cleaned.startswith('>>>') or cleaned.startswith('...'):
        return True
        
    # Comments
    if cleaned.startswith('#'):
        return True
        
    # Variable assignment, e.g. "x = 1" or "a, b = 1, 2"
    # But avoid matching things like "Objectives covered by the block (6 items)"
    # or tags/headers
    if ' = ' in cleaned and not any(kw in cleaned for kw in ['Objectives', 'Exam block', 'Platform', 'python_implementation']):
        return True
        
    # Modules and Packages layout specific
    if block_name == "Modules and Packages" and (cleaned.startswith('package/') or cleaned.startswith('subpackage') or cleaned.startswith('module')):
        return True
        
    return False

def clean_metadata_lines(text):
    lines = text.split('\n')
    cleaned_lines = []
    for line in lines:
        stripped = line.strip()
        # Skip header lines, objectives, running headers, and footers
        if (stripped.startswith('Exam block') or
            stripped.startswith('Objectives covered') or
            stripped.startswith('*') or
            stripped.startswith('ideas:') or
            stripped.startswith('grammar vs class') or
            stripped.startswith('Platform:') or
            stripped.startswith('platform:') or
            stripped.startswith('searching for modules') or
            stripped.startswith('except , except:-except') or
            stripped.startswith('self-defined exceptions') or
            stripped.startswith('ASCII , UNICODE, UTF-8') or
            stripped.startswith('.sort(), sorted(),') or
            stripped.startswith('list comprehension:') or
            stripped.startswith('lambda as as') or
            re.search(r'\(\d+%\)', stripped) or # Match percentage anywhere in line due to wrapping
            # Wrapped objectives
            (stripped.startswith('random') and 'seed' in stripped) or
            stripped.startswith('python_implementation') or
            stripped == 'numbers)' or
            stripped == 'operators' or
            stripped == 'modes' or
            stripped.startswith('lambda as as arguments') or
            ('__module__' in stripped and '__bases__' in stripped) or
            stripped == '__bases__ properties' or
            stripped == ''):
            continue
        cleaned_lines.append(line)
    return "\n".join(cleaned_lines)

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
        # We skip split 253 if it's empty (the trailing newline)
        if idx == len(splits) - 1 and len(split_text.strip()) <= 1:
            continue
            
        block_name = get_block_name(idx)
        
        # 1. Separate Explanation
        exp_parts = re.split(r'Explanation\s*:', split_text, flags=re.IGNORECASE)
        main_part = exp_parts[0]
        explanation = exp_parts[1].strip() if len(exp_parts) > 1 else ""
        
        # Clean metadata lines from main part
        main_part_cleaned = clean_metadata_lines(main_part)
        lines = [line.rstrip() for line in main_part_cleaned.split('\n')]
        
        # 2. Extract Options
        option_lines_indices = []
        for i, line in enumerate(lines):
            stripped = line.strip()
            if stripped.startswith('( )') or stripped.startswith('(X)') or stripped.startswith('[ ]') or stripped.startswith('[X]'):
                option_lines_indices.append(i)
        
        options = []
        qc_lines = []
        
        if option_lines_indices:
            first_opt_idx = option_lines_indices[0]
            qc_lines = lines[:first_opt_idx]
            
            for i in range(len(option_lines_indices)):
                curr_idx = option_lines_indices[i]
                next_idx = option_lines_indices[i+1] if i+1 < len(option_lines_indices) else len(lines)
                
                opt_line = lines[curr_idx].strip()
                is_correct = opt_line.startswith('(X)') or opt_line.startswith('[X]')
                opt_text = opt_line[3:].strip()
                
                continuation = []
                for j in range(curr_idx + 1, next_idx):
                    continuation.append(lines[j].strip())
                if continuation:
                    opt_text += " " + " ".join(continuation)
                
                opt_text = re.sub(r'\s+', ' ', opt_text).strip()
                
                options.append({
                    "id": chr(65 + len(options)),
                    "text": opt_text,
                    "isCorrect": is_correct
                })
        else:
            qc_lines = lines

        # 3. Separate question title and code snippet
        in_code = False
        final_q_lines = []
        final_c_lines = []
        
        for line in qc_lines:
            if not in_code:
                if is_code_start(line, block_name):
                    in_code = True
            
            if in_code:
                final_c_lines.append(line)
            else:
                final_q_lines.append(line)
                
        question_text = " ".join([l.strip() for l in final_q_lines if l.strip()])
        question_text = re.sub(r'\s+', ' ', question_text).strip()
        
        # If the code snippet starts with line numbers, keep them
        code_snippet = "\n".join(final_c_lines).strip()
        
        # Clean explanation
        explanation_cleaned = re.sub(r'\s+', ' ', explanation).strip()
        correct_answer_ids = [opt["id"] for opt in options if opt["isCorrect"]]
        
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
