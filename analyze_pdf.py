from pypdf import PdfReader

reader = PdfReader('PCAP_QNS.pdf')
print(f"Total pages: {len(reader.pages)}")

full_text = ''
for p in reader.pages:
    t = p.extract_text()
    if t:
        full_text += t + '\n'

# Count Answer markers
answer_count = full_text.count('Answer\t>>>')
print(f"Total questions (Answer >>> markers): {answer_count}")

# Find block headers
for i, page in enumerate(reader.pages):
    t = page.extract_text()
    if t and 'Exam\tblock' in t:
        lines = t.split('\n')
        for line in lines[:5]:
            if 'Exam' in line and 'block' in line:
                print(f"Page {i+1}: {line.replace(chr(9), ' ')}")
                break
