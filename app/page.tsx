'use client'

import React, { useState } from 'react'
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { Loader2, Copy, Sparkles, FileText, Briefcase } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

export default function ResumeAnalyzer() {
  const [resume, setResume] = useState('')
  const [jobDescription, setJobDescription] = useState('')
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState('')
  const [copied, setCopied] = useState(false)
  const [isStreaming, setIsStreaming] = useState(false)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setIsStreaming(true)
    setResult('')
    setCopied(false)
    setOpen(true)

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          resume,
          jobDescription,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to analyze')
      }

      const reader = response.body?.getReader()
      const decoder = new TextDecoder()

      if (!reader) {
        throw new Error('No reader available')
      }

      let accumulatedText = ''

      while (true) {
        const { done, value } = await reader.read()

        if (done) {
          break
        }

        const chunk = decoder.decode(value, { stream: true })
        const lines = chunk.split('\n')

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6)

            if (data === '[DONE]') {
              setIsStreaming(false)
              break
            }

            try {
              const parsed = JSON.parse(data)
              if (parsed.content) {
                accumulatedText += parsed.content
                setResult(accumulatedText)
              }
            } catch (e) {
              // Skip invalid JSON
            }
          }
        }
      }
    } catch (err) {
      console.error(err)
      setResult('**Error:** Failed to analyze. Please check your API key and try again.')
      setIsStreaming(false)
    } finally {
      setLoading(false)
    }
  }

  const canSubmit = resume.trim() !== '' && jobDescription.trim() !== ''

  async function copy() {
    try {
      await navigator.clipboard.writeText(result)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {}
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 flex items-center justify-center px-24 py-8">
      <div className="w-full max-w-6xl">
        {/* Header */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 mb-3">
            <Sparkles className="h-6 w-6 text-indigo-600" />
            <h1 className="text-4xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
              Resume Analyser
            </h1>
          </div>
          <p className="text-slate-600 text-lg">
            Analyze how well your resume matches the job description
          </p>
        </div>

        {/* Main Form */}
        <form onSubmit={onSubmit} className="space-y-8">
          {/* Resume Input - Row 1 */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-indigo-600" />
              <Label htmlFor="resume" className="text-lg font-semibold text-slate-800">
                Resume Content
              </Label>
            </div>
            <Textarea
              id="resume"
              placeholder="Paste your resume content here... Include your experience, skills, education, and achievements."
              value={resume}
              onChange={(e) => setResume(e.target.value)}
              className="h-[200px] w-full p-6 text-base bg-white border-2 border-slate-200 focus-visible:border-indigo-500 focus-visible:ring-indigo-200 resize-none shadow-sm overflow-y-auto"
            />
            <p className="text-sm text-slate-500">
              {resume.split(/\s+/).filter(Boolean).length} words
            </p>
          </div>

          {/* Job Description Input - Row 2 */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Briefcase className="h-5 w-5 text-indigo-600" />
              <Label htmlFor="jobDescription" className="text-lg font-semibold text-slate-800">
                Job Description
              </Label>
            </div>
            <Textarea
              id="jobDescription"
              placeholder="Paste the job description here... Include required skills, qualifications, and responsibilities."
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              className="h-[200px] w-full p-6 text-base bg-white border-2 border-slate-200 focus-visible:border-indigo-500 focus-visible:ring-indigo-200 resize-none shadow-sm overflow-y-auto"
            />
            <p className="text-sm text-slate-500">
              {jobDescription.split(/\s+/).filter(Boolean).length} words
            </p>
          </div>

          {/* Analyze Button */}
          <div className="flex justify-center pt-6">
            <Button 
              type="submit" 
              disabled={!canSubmit || loading}
              size="lg"
              className="px-16 py-7 text-lg font-semibold bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-5 w-5" />
                  Analyze
                </>
              )}
            </Button>
          </div>
        </form>
      </div>

      {/* Result Modal with Streaming */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-3xl max-h-[85vh] bg-white border-slate-200 flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-slate-900">
              Resume Analysis
            </DialogTitle>
            <DialogDescription className="text-slate-600">
              {isStreaming ? 'Analyzing your resume...' : 'Analysis complete'}
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-lg border-2 border-slate-200 bg-slate-50 p-6 overflow-y-auto flex-1">
            <div className="prose prose-slate max-w-none">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {result || 'Waiting for analysis...'}
              </ReactMarkdown>
              {isStreaming && (
                <span className="inline-block w-2 h-5 bg-indigo-600 animate-pulse ml-1" />
              )}
            </div>
          </div>

          <DialogFooter className="flex-row justify-end gap-3 pt-4">
            <Button 
              type="button" 
              variant="outline" 
              onClick={copy}
              disabled={isStreaming || !result}
              className="border-slate-300 hover:bg-slate-100"
            >
              <Copy className="mr-2 h-4 w-4" />
              {copied ? 'Copied!' : 'Copy Analysis'}
            </Button>
            <Button 
              type="button" 
              onClick={() => setOpen(false)}
              className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
