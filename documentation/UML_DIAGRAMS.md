# UML Diagrams — Use Case & Class Diagrams

## 1. Use Case Diagram

```mermaid
flowchart LR
    Reader(["Public Reader"])
    Author(["Author"])
    Reviewer(["Reviewer"])
    SecEd(["Section Editor"])
    EIC(["Editor-in-Chief"])
    Admin(["Administrator"])
    AI(["Citation AI Service\n(Python Microservice)"])

    subgraph Journal["SCDS Journal Platform"]
        UC1["Browse & Search Published Articles"]
        UC2["Download Article PDF & Copy Citation"]
        UC3["Register / Login / Reset Password"]
        UC4["Submit Manuscript & Upload PDF"]
        UC5["Suggest Research Cluster (Naive Bayes ML)"]
        UC6["Upload Revision & Track Status"]
        UC7["Accept / Decline Blind Review Invitation"]
        UC8["Submit Blind Peer Review Rubric"]
        UC9["Assign Reviewers / Run CSP Solver"]
        UC10["Run Live Citation AI Audit & Export Report"]
        UC11["Evaluate Submission via KB (PL) & STRIPS Plan"]
        UC12["Explore Research Graph (BFS/DFS/UCS/A*)"]
        UC13["Issue Editorial Decision (Accept/Revise/Reject)"]
        UC14["Publish Article (Issue / Optional DOI)"]
        UC15["Manage Users, Roles & View Analytics"]
    end

    Reader --> UC1
    Reader --> UC2
    Reader --> UC3

    Author --> UC3
    Author --> UC4
    Author --> UC5
    Author --> UC6
    Author --> UC12

    Reviewer --> UC7
    Reviewer --> UC8

    SecEd --> UC9
    SecEd --> UC10
    SecEd --> UC11
    SecEd --> UC12
    SecEd --> UC13

    EIC --> UC9
    EIC --> UC10
    EIC --> UC11
    EIC --> UC13
    EIC --> UC14

    Admin --> UC15
    Admin --> UC14

    UC10 -.-> AI
```

---

## 2. UML Class Diagram (Domain & AI Component Suite)

```mermaid
classDiagram
    class User {
        +String id
        +String email
        +String name
        +String role
        +String affiliation
        +Boolean isActive
    }

    class ResearchCluster {
        +String id
        +String name
        +String slug
        +Int sortOrder
    }

    class Submission {
        +String id
        +String title
        +String abstract
        +String articleType
        +String status
        +String manuscriptUrl
        +DateTime submittedAt
    }

    class Review {
        +String id
        +Int round
        +String decision
        +String scores
        +Boolean isComplete
        +String invitationStatus
    }

    class CitationCheck {
        +String id
        +String manuscriptKey
        +String requestHash
        +String claimText
        +String evidenceText
        +String resultJson
        +String modelId
    }

    class Article {
        +String id
        +String title
        +String doi
        +String pdfUrl
        +Int viewCount
        +Int downloadCount
        +DateTime publishedAt
    }

    class SearchEngine {
        +runBFS(startId, goalId) SearchResult
        +runDFS(startId, goalId) SearchResult
        +runUCS(startId, goalId) SearchResult
        +runAStar(startId, goalId) SearchResult
        +compareSearchAlgorithms(startId, goalId)
    }

    class ReviewerCspSolver {
        +solveReviewerAssignmentCsp(submissions, reviewers) CspSolution
        -isConsistent(variable, reviewer) Boolean
        -legalDomain(variable) CspReviewer[]
        -backtrack(unassigned) Boolean
    }

    class EditorialKbPlanner {
        +extractPropositionalFacts(input) String[]
        +runKbForwardChaining(input) KbInferenceResult
        +planEditorialWorkflow(input) PlanResult
    }

    class NaiveBayesClusterClassifier {
        +classifyResearchCluster(title, abstract, extraDocs) ClassificationResult
    }

    class OpenCitationService {
        +String model_name
        +String device
        +assess(claim, evidence, explain, request_id) Dict
        +runtime_info() Dict
        -_raw_nli_logits(claim, evidence) List~float~
        -_score_heads(claim, evidence) Tuple
    }

    class JobQueue {
        +String path
        +Boolean ready
        +submit(payload) Dict
        +get(job_id) Dict
        +work() void
    }

    User "1" --> "0..*" Submission : submits
    User "1" --> "0..*" Review : authors
    ResearchCluster "1" --> "0..*" Submission : categorizes
    Submission "1" --> "0..*" Review : evaluated by
    Submission "1" --> "0..*" CitationCheck : audited by
    Submission "1" --> "0..1" Article : published as
    SearchEngine ..> ResearchCluster : traverses
    ReviewerCspSolver ..> Submission : assigns
    ReviewerCspSolver ..> User : selects reviewers
    EditorialKbPlanner ..> Submission : evaluates & plans
    NaiveBayesClusterClassifier ..> ResearchCluster : predicts
    JobQueue "1" --> "1" OpenCitationService : dispatches
    OpenCitationService ..> CitationCheck : produces Schema v2
```
