# Product Requirements Document: PCAP Practice Portal

## 1. Product Overview
**Purpose**: To provide a premium, interactive web application for students preparing for the Python Certified Associate Programmer (PCAP) exam, with a heavy emphasis on Object-Oriented Programming (OOP) concepts.
**Target Audience**: Python learners and students preparing for the PCAP certification who need high-quality, exam-style MCQ practice.
**Success Metrics**:
- High user engagement (measured by the number of questions completed per session).
- Flawless content extraction of 200+ questions from the provided PDF.
- Sub-100ms UI responsiveness for answer selection and validation.
- Positive feedback on the readability of Python code snippets and overall UX.

## 2. User Flow & Experience
The core quiz loop follows a strict, highly interactive path:
1. **Initial Load**: The user is presented with the first PCAP MCQ question. The layout cleanly separates the question text, the Python code snippet, and the available options.
2. **Answer Selection**: The user selects an option via radio buttons or interactive cards. The selected state is visually highlighted immediately.
3. **Submission**: The user clicks the "Submit Answer" button. 
4. **Reveal Answer**: The user clicks "Show Answer". The UI transitions smoothly (150-300ms) to reveal the correct option (highlighted in green/success) and incorrect options (muted or highlighted in red/danger if selected). An explanation block fades in below.
5. **Progression**: The user clicks "Next Question" to proceed to the next item, resetting the UI state while preserving the session progress counter.

## 3. Functional Requirements
- **Question Display**: Render questions with markdown support. Python code blocks must be syntax-highlighted.
- **Answer Selection**: Single-choice selection mechanism. Users cannot select multiple options.
- **Validation**: "Submit Answer" is disabled until an option is selected. Once submitted, selections are locked.
- **Progression**: Track the current question index (`currentQuestionIndex`) and score (`correctAnswers`) using local state. Display progress (e.g., "Question 4 of 50").
- **State Management**: Utilize React local state (`useState`) to manage the active session. Optionally use `localStorage` to persist progress between browser reloads.

## 4. Content Strategy: OOP Prioritization
The content database consists of ~253 questions extracted from the provided `PCAP_QNS.pdf`.
**OOP Focus (CRITICAL)**: 
The extraction algorithm and quiz engine must heavily prioritize Exam Block #4 (Object-Oriented Programming, found around pages 35 and 135). 
- **Extraction Pipeline**: A Python script using `pypdf` or `pdfplumber` will parse the PDF, leveraging regex to identify question blocks, code snippets, options, and the "Answer >>>" marker.
- **Tagging**: Questions extracted from Exam Block #4 must be automatically tagged with `Tags=["OOP"]`.
- **Serving Strategy**: The quiz algorithm will be weighted to serve OOP-tagged questions more frequently or feature a dedicated "OOP Masterclass" mode.

## 5. UI/UX Design System (Pro Max)
The application will utilize a modern, premium "ui-ux-pro-max" aesthetic, specifically a sleek dark mode.
- **Visual Style**: Clean minimalism, dark mode by default (e.g., `bg-zinc-950` with `text-zinc-50`), utilizing glassmorphism for cards and subtle glows for active elements.
- **Typography**: 
  - Interface Text: `Inter` or `Outfit` for maximum modern readability.
  - Code Snippets: `JetBrains Mono` or `Fira Code` to ensure exact character spacing and professional Python presentation.
- **Component States & Interaction**:
  - **Hover**: Subtle translate-y (-2px) and shadow enhancement.
  - **Selected**: Highlighted with an accent color (e.g., vibrant indigo or violet) and a border glow.
  - **Correct/Success**: Smooth transition to emerald green (`bg-emerald-500/20`, `border-emerald-500`).
  - **Incorrect/Danger**: Smooth transition to rose red (`bg-rose-500/20`, `border-rose-500`).
- **Animations**: Implement 150-300ms smooth micro-interactions (using Framer Motion or Tailwind transitions) for selecting answers, submitting, and revealing explanations.
- **Accessibility**: Enforce high contrast ratios (4.5:1 minimum) for all text against backgrounds. Full keyboard navigability (Tab to select options, Enter to submit).

## 6. Technical & Front-End Architecture
- **Framework**: Next.js (App Router) or Vite + React for rapid, highly optimized rendering.
- **Styling**: TailwindCSS combined with `shadcn/ui` for accessible, premium unstyled components that can be heavily themed.
- **Icons & Animations**: `lucide-react` for iconography, `framer-motion` for fluid state transitions.
- **Data Schema**: The extracted PDF content will be structured into a clean JSON array served locally:
```json
{
  "id": "q-142",
  "questionText": "What is the expected output of the following code?",
  "codeSnippet": "class A:\n    def __init__(self):\n        self.a = 1\n...",
  "options": [
    {"id": "A", "text": "1"},
    {"id": "B", "text": "AttributeError"},
    {"id": "C", "text": "SyntaxError"}
  ],
  "correctAnswerId": "B",
  "explanation": "The attribute 'a' is private...",
  "tags": ["OOP", "Exam Block 4"]
}
```
