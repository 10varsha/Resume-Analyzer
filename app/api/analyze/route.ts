import OpenAI from 'openai'
import { NextRequest } from 'next/server'

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
})

function buildPrompt(resume: string, jd: string): string {
  return `Follow these instructions exactly (the JD and resume are already provided).

Hard rules: Do not give STAR or answer-structuring tips. Keep the tone practical, confident, not boastful. Treat projects as collaborative: credit the team and state my specific contributions using verbs like collaborated, contributed, implemented, supported, owned X component; mention team size or structure when useful. Be honest about experience length; if exposure is partial, say so and show adjacent strengths. Use concrete tools, stacks, and methods (Jira, GitHub, Jenkins, Agile/Scrum). Prefer numbers and outcomes (e.g., reduced p95 latency 28%, supported 5K+ users, zero-downtime deploy). If the JD asks for something I don’t clearly have, flag it and provide a pivot. If I used templates or existing libraries, acknowledge that. Maintenance and bug-fixing are valid; explain impact. Reflect teamwork: code reviews, stand-ups, comms. Quantify where possible. Stay humble, give credit, share lessons learned. Do not inflate years of experience; explain realistically when I led and when I learned or helped others.

Understanding the job requirements: extract the top 8–12 requirements ranked by JD signal strength. For each requirement include four fields only: Skill/Tool/Outcome; Priority (High/Med/Low); Evidence in my resume (Clear/Partial/Not Evident); Exact JD cues (short quoted phrases). After that, provide a Match Map that links my resume lines to those requirements using short verbatim phrases where helpful.

What I should focus on in the interview: for every requirement marked Clear or Partial, provide how to frame it as 2–4 concise talking points I can say, referencing real examples from my resume; include the specific tools/tech I used and one metric or outcome; use collaborative wording such as “Team of N (roles); I was responsible for …; we shipped …; impact …”. Then provide 1–2 micro-phrases I can reuse almost verbatim. Include context tags in parentheses at the end: team size, process (Agile/Scrum), environment (Jira, Git, CI/CD), constraints (deadline, SLO, budget).

What I should not claim and how to pivot: list the JD items not clearly evidenced. For each missing item, provide four elements in one line: Don’t claim (exact thing); If asked, pivot to (adjacent skills/experiences with specifics); Bridge script (1–2 respectful sentences showing overlap and willingness to learn); Up-skill proof (course, lab, small project, contribution, or concrete terminology I can discuss).

Do this / avoid that comparison table: produce a table with columns Do This; Avoid That; Concrete Example (one realistic sentence I could say). Rows should cover at least these areas and add others if the JD implies them: Scripting & Automation; Data Management (SQL/ETL/lineage/governance); Analysis & Observability (dashboards/alerts/p95-p99/RCA); BCP/DR (RTO/RPO/tabletops/failover drills); Cloud/Infra (AWS/Azure/GCP/IaC/networking basics); Security/Access (IAM/secrets/least privilege); CI/CD & Release Management; Stakeholder Communication.

Risk flags and fixes (fast read): identify places where I might over-own outcomes and rewrite them as collaborative with my slice; check for any area where years of experience could be inferred as inflated and suggest precise phrasing (e.g., “~18 months hands-on with Terraform; initially paired with a senior for module design”); list JD jargon to mirror and jargon to avoid.

Likely interview probes: produce 8–12 likely questions derived from the JD. For each question state what they’re really testing; list the key bullet hits I should mention from my resume including one tool and one metric; add a short team-context line naming who I partnered with and how. Do not provide full answers or STAR templates.

Optional one-minute opening and closing: draft a 45–60 second opening tailored to the JD that highlights skills, outcomes, collaboration stance, and 1–2 metrics; draft a 20–30 second closing that reinforces fit and learning posture without sounding junior.

Output format: use clear headings and tight bullets in your final output (the deliverable), quote short JD phrases where helpful, keep every line actionable (what to say, which tool, which metric). If the JD or resume is missing information, mark “Not provided” and proceed without asking questions back.

Style examples to emulate in phrasing: “In a team of 5 (2 BE, 2 FE, me as DevOps), I implemented Terraform modules for VPC and ECS; we achieved repeatable environment spins; result: setup time cut ~40%.” “I contributed Python scripts to automate log parsing for incident triage; impact: MTTR reduced from ~50 to ~30 minutes.” “While I haven’t owned full Kubernetes ops, I managed Dockerized services on ECS and wrote CI workflows; I can ramp on k8s leveraging my IaC background.”`
}

export async function POST(req: NextRequest) {
  try {
    const { resume, jobDescription } = await req.json()

    const userPrompt = buildPrompt(resume, jobDescription)

    const encoder = new TextEncoder()

    const stream = new ReadableStream({
      async start(controller) {
        try {
          const completion = await openai.chat.completions.create({
            model: 'gpt-4o',
            messages: [
              {
                role: 'system',
                content:
                  'You are an expert career coach and interview preparation specialist. Your role is to provide detailed, actionable, and realistic interview guidance by analyzing resumes against job descriptions. Focus on practical insights, not generic advice.',
              },
              {
                role: 'user',
                content: userPrompt,
              },
            ],
            stream: true,
            temperature: 0.7,
            max_tokens: 4000,
          })

          for await (const chunk of completion) {
            const content = chunk.choices[0]?.delta?.content || ''
            if (content) {
              const data = `data: ${JSON.stringify({ content })}\n\n`
              controller.enqueue(encoder.encode(data))
            }
          }

          controller.enqueue(encoder.encode('data: [DONE]\n\n'))
          controller.close()
        } catch (error) {
          console.error('OpenAI API Error:', error)
          controller.error(error)
        }
      },
    })

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    })
  } catch (error) {
    console.error('API Error:', error)
    return new Response(
      JSON.stringify({ error: 'Failed to analyze. Please check your inputs and try again.' }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    )
  }
}
