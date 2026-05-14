# HAAZIQ: Healthcare Assisted AI Zonal Intelligence for Quality Care
## Comprehensive System Architecture & Intelligence Layer Description

**HAAZIQ** is a multi-tier, AI-orchestrated Clinical Decision Support System (CDSS) designed for scalable zonal healthcare. It integrates heterogeneous data streams (acoustic, physiological, and clinical) through a decoupled intelligence layer to produce actionable, expert-vetted diagnostic outcomes.

---

### 1. Hierarchical System Architecture

The HAAZIQ infrastructure is categorized into four distinct layers, ensuring separation of concerns and clinical safety.

![HAAZIQ Full System Architecture](HAAZIQ_Full_Architecture_Complex.png)

---

### 2. Clinical Data Pipeline: Sequential Inference Flow

The pipeline represents the "Life of a Visit" within HAAZIQ, showing how raw clinical input is transformed into expert-approved diagnostic reports.

![HAAZIQ Pipeline Flow](HAAZIQ_Pipeline_Diagram.png)

**The Sequential Pipeline Phases:**
1.  **Clinical Intake**: Capture of patient demographics, history, and vitals via the Reception and Triage modules.
2.  **Intelligence Layer Synthesis**: 
    *   **Acoustic Processing**: Conversion of clinical dialogue into text using localized Whisper models.
    *   **Contextual Summarization**: Distilling symptoms and examination findings into an evidence packet.
    *   **Diagnostic Orchestration**: LLM-driven generation of SOAP (Subjective, Objective, Assessment, Plan) notes.
3.  **Specialist Decision Support**: AI-suggested referral matching with urgency classification.
4.  **Expert Evaluation Loop**: A mandatory Human-in-the-Loop (HITL) validation where specialists review and finalize the diagnostic outcome.

---

### 3. Detailed Intelligence Layer Components

| Component | Architecture Role | Clinical Impact | Technical Mechanism |
| :--- | :--- | :--- | :--- |
| **Acoustic Bridge** | Data Ingestion | Captures nuance in doctor-patient dialogue. | Whisper inference (Local/Cloud) with timestamping. |
| **Intake Summarizer** | Feature Extraction | Consolidates unstructured notes for cognitive relief. | Context-windowed LLM synthesis of symptoms & vitals. |
| **SOAP Orchestrator** | Structured Output | Generates industry-standard clinical documentation. | Multi-modal prompt chaining (Subjective, Objective, Assessment, Plan). |
| **Disposition Triage** | Risk Mitigation | Identifies red flags and suggested clinical paths. | Zero-shot classification into Emergency, GP, or Specialist. |
| **Referral Engine** | System Routing | Matches patient pathology to optimal specialty. | Embedding-based matching vs. clinical descriptor analysis. |
| **Expert Vetting** | Safety Layer | Final gateway for diagnostic accountability. | Specialized Specialist UI for acceptance/rejection of AI paths. |

---

### 4. Technical Infrastructure & Governance

*   **Version Control**: Independent model versioning for each service (e.g., GPT-4o for Triage vs. Local Llama-3 for SOAP).
*   **Auditability**: Every AI interaction captures input context, raw JSON output, model version, and clinician override reasons.
*   **Performance Tracking**: Automated latency monitoring and confidence thresholding (0.6 minimum) for all generative outputs.
