import pdfplumber
import re
import json
import sys
import os

def clean_metadata_lines(lines_with_meta):
    cleaned = []
    for line in lines_with_meta:
        stripped = line["text"].strip()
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
            re.search(r'\(\d+%\)', stripped) or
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
        cleaned.append(line)
    return cleaned

def is_code_start(line_text, block_name):
    stripped = line_text.strip()
    if not stripped:
        return False
        
    cleaned = re.sub(r'^\d+\s*\|?\s*', '', stripped).strip()
    
    code_start_keywords = [
        'def ', 'class ', 'import ', 'from ', 'try', 'except', 'finally', 
        'for ', 'while ', 'if ', 'print', 'raise ', 'return ', 'pass', 
        'assert ', 'global ', 'nonlocal ', 'del ', 'lambda '
    ]
    
    for kw in code_start_keywords:
        if cleaned.startswith(kw):
            return True
            
    if cleaned.startswith('>>>') or cleaned.startswith('...'):
        return True
        
    if cleaned.startswith('#'):
        return True
        
    if ' = ' in cleaned and not any(kw in cleaned for kw in ['Objectives', 'Exam block', 'Platform', 'python_implementation']):
        return True
        
    if block_name == "Modules and Packages" and (cleaned.startswith('package/') or cleaned.startswith('subpackage') or cleaned.startswith('module')):
        return True
        
    return False

def extract_all_snippets():
    pdf_path = 'PCAP_QNS.pdf'
    if not os.path.exists(pdf_path):
        print(f"Error: {pdf_path} not found.")
        sys.exit(1)
        
    print("Extracting lines from PDF...")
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
                pdf_lines.append({"text": line_text, "x0": x0})

    # Split by "Question >>>"
    splits = []
    current_split = []
    for line in pdf_lines:
        if re.search(r'Question\s*>>>', line["text"]):
            splits.append(current_split)
            current_split = []
        else:
            current_split.append(line)
    splits.append(current_split)
    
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

    snippets_by_qid = {}

    for idx, split_lines in enumerate(splits):
        if idx == len(splits) - 1 and len(split_lines) == 0:
            continue
            
        block_name = get_block_name(idx)
        
        # Find Explanation split
        exp_idx = -1
        for i, line in enumerate(split_lines):
            if re.search(r'Explanation\s*:', line["text"], re.IGNORECASE):
                exp_idx = i
                break
                
        if exp_idx != -1:
            main_lines = split_lines[:exp_idx]
        else:
            main_lines = split_lines
            
        main_lines_cleaned = clean_metadata_lines(main_lines)
        
        # Find Option lines
        option_lines_indices = []
        for i, line in enumerate(main_lines_cleaned):
            stripped = line["text"].strip()
            if stripped.startswith('( )') or stripped.startswith('(X)') or stripped.startswith('[ ]') or stripped.startswith('[X]'):
                option_lines_indices.append(i)
                
        qc_lines = []
        if option_lines_indices:
            first_opt_idx = option_lines_indices[0]
            qc_lines = main_lines_cleaned[:first_opt_idx]
        else:
            qc_lines = main_lines_cleaned

        # Separate question and code snippet
        in_code = False
        final_c_lines = []
        
        for line in qc_lines:
            if not in_code:
                if is_code_start(line["text"], block_name):
                    in_code = True
            
            if in_code:
                final_c_lines.append(line)
                
        code_snippet = ""
        if final_c_lines:
            valid_x0s = [line["x0"] for line in final_c_lines if line["text"].strip() and not line["text"].strip().startswith("#")]
            if not valid_x0s:
                valid_x0s = [line["x0"] for line in final_c_lines if line["text"].strip()]
            if valid_x0s:
                baseline = min(valid_x0s)
                new_c_lines = []
                for line in final_c_lines:
                    text_line = line["text"]
                    if not text_line.strip():
                        new_c_lines.append("")
                        continue
                    x0 = line["x0"]
                    diff = x0 - baseline
                    spaces = int(round(diff / 4.14)) if diff > 0 else 0
                    new_c_lines.append(" " * spaces + text_line)
                code_snippet = "\n".join(new_c_lines).strip()
            else:
                code_snippet = "\n".join([l["text"] for l in final_c_lines]).strip()
                
        qid = f"q-{idx+1}"
        snippets_by_qid[qid] = code_snippet
        
    return snippets_by_qid

def process_chunk(chunk_id):
    chunk_path = f"src/data/questions_chunk_{chunk_id}.json"
    if not os.path.exists(chunk_path):
        print(f"Error: {chunk_path} not found.")
        sys.exit(1)
        
    with open(chunk_path, "r", encoding="utf-8") as f:
        questions = json.load(f)
        
    snippets_by_qid = extract_all_snippets()
    
    print(f"Applying indentation to chunk {chunk_id}...")
    updated_count = 0
    for q in questions:
        qid = q["id"]
        if qid in snippets_by_qid:
            q["codeSnippet"] = snippets_by_qid[qid]
            updated_count += 1
            
    with open(chunk_path, "w", encoding="utf-8") as f:
        json.dump(questions, f, indent=2, ensure_ascii=False)
        
    print(f"Successfully processed chunk {chunk_id}. Updated {updated_count} questions.")

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python reconstruct_indentation.py <chunk_id>")
        sys.exit(1)
    process_chunk(sys.argv[1])
