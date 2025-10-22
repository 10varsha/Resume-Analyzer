import OpenAI from 'openai'
import { NextRequest } from 'next/server'

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
})

function buildPrompt(resume: string, jd: string): string {
  return `I want you to analyze a job description and my resume, and give me a focused interview prep guide. Do not give me STAR structure help or answer structuring advice—I already know how to do that. Instead, give me the following:

**Understanding the Job Requirements**
Break down the job description into what the role is truly looking for. List what specific skills, tools, and outcomes are most important. Explain which of those match my resume and where my experience fits naturally.

**What I Should Focus On in the Interview**
For each skill or requirement that I match, tell me exactly how I should talk about it in an interview. Use real examples from my resume and describe how to phrase it in a way that fits the job.

**What I Should NOT Claim**
Call out any job description points that I do not clearly have in my experience. Tell me exactly how to pivot in the interview if asked—what adjacent skills or experiences I can talk about instead.

**What to Highlight vs. What to Avoid**
Give me a comparison table (like a "Do This / Avoid That") across key areas like scripting, data management, analysis, BCP, and cloud. Use specific tools, terms, and realistic examples.

The tone should be realistic, practical, and assume I want to sound confident but not fake.

**Additional Guidance for Crafting Answers:**

When describing or answering questions about project work, do not claim full ownership of the entire project. Instead, acknowledge that projects typically involve collaborative efforts with multiple team members, each contributing in different roles or capacities. Emphasize your specific responsibilities and contributions clearly, while showing appreciation for the team dynamics and collaboration.

- Focus on what you did: your specific tasks, decisions, or ownership
- Use verbs like "collaborated on", "contributed to", "was responsible for", "implemented", "supported", etc.
- Mention team size or structure if helpful (e.g., "Worked in a team of 5 developers, including 2 backend and 2 frontend engineers.")
- Say what you led or owned without sounding like you did everything
- Use "we" when referring to the project's overall scope or shared outcomes
- Use "I" when talking about your specific input
- If you used templates, existing tools, or libraries, mention them
- If you fixed bugs or maintained a part of the project, that's still valid — just explain its impact
- Reflect on teamwork: how you communicated, shared code (e.g., Git), did code reviews, participated in stand-ups, etc.
- List relevant stacks, tools (e.g., Jira, GitHub, Jenkins), and methodologies (Agile, Scrum). This helps set the context and validates your environment.
- Show problem-solving. Mention bugs, bottlenecks, deadlines, and how you navigated them.
- If possible, quantify impact: "reduced load time by 30%", "helped onboard 5K+ users", "deployed to production with zero downtime"
- Stay humble, give credit to teammates when relevant, and share lessons learned if appropriate
- Explain based on time span and overall experience—stick with the years of experience for the roles you have mentioned. Don't overdo it. Mention where sometimes you took help and sometimes you helped your juniors.

I have given you:

**My Resume:**
${resume}

**The Job Description:**
${jd}

Your job is to give me back actionable insights—not general advice.`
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
