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
                # To be robust, pick the match with the minimum coordinate or sequence matching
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
