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
