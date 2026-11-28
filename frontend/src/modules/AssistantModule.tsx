import { useId, useRef, useState } from 'react';
import { Bot, Send, Sparkles } from 'lucide-react';
import { api } from '../services/api';
import type { AirQualityResponse, AssistantResponse, FamilyProfile } from '../types/vayu';

interface AssistantModuleProps {
  aqiData: AirQualityResponse;
  profile: FamilyProfile;
}

const QUICK_PROMPTS = [
  'Is it safe for my children to play outdoors right now?',
  'When should we ventilate our apartment today?',
  'How can we reduce traffic pollution exposure on our commute?',
  'What indoor precautions matter most at current PM2.5 and NO2 levels?',
];

export function AssistantModule({ aqiData, profile }: AssistantModuleProps) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<AssistantResponse | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const inputId = useId();

  async function submitQuestion(text: string) {
    const trimmed = text.trim();
    if (trimmed.length < 3) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.askAssistant(
        trimmed,
        aqiData.location.latitude,
        aqiData.location.longitude,
        aqiData.location.name,
        profile
      );
      setResponse(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI assistant.');
    } finally {
      setLoading(false);
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    void submitQuestion(question);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (e.nativeEvent.isComposing || e.keyCode === 229) {
        return;
      }
      formRef.current?.requestSubmit();
    }
  }

  return (
    <div className="animate-vayu-enter space-y-6">
      <section className="relative overflow-hidden rounded-3xl border border-white/12 bg-gradient-to-br from-[#132620] to-[#0D1613] p-6 shadow-[0_20px_50px_rgba(0,0,0,0.4)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#34D399]/15 text-[#34D399] ring-1 ring-[#34D399]/35">
              <Bot className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#F2F6F4]">
                AI Air Quality Assistant
              </h2>
              <p className="text-xs text-[#8CA196]">
                Grounded strictly in live Open-Meteo readings for {aqiData.location.name} (US AQI{' '}
                <span className="font-mono-num font-semibold text-[#34D399]">
                  {aqiData.current.us_aqi ?? '—'}
                </span>
                )
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#34D399]/30 bg-[#34D399]/10 px-3 py-1 text-xs font-semibold text-[#6EE7B7]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Never invents live AQI
          </span>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => {
                setQuestion(prompt);
                void submitQuestion(prompt);
              }}
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-left text-xs font-medium text-[#D6E2DC] transition hover:border-[#34D399]/40 hover:bg-[#34D399]/12 hover:text-white"
            >
              {prompt}
            </button>
          ))}
        </div>

        <form ref={formRef} onSubmit={handleFormSubmit} className="mt-5 space-y-3">
          <div>
            <label htmlFor={inputId} className="mb-1.5 block text-sm font-semibold text-[#E5ECE8]">
              Ask about air quality, outdoor safety, or household actions
            </label>
            <textarea
              id={inputId}
              rows={3}
              required
              minLength={3}
              maxLength={800}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Example: Should we walk to school at 8 AM or take the metro?"
              className="w-full rounded-2xl border border-white/12 bg-[#09100E] p-3.5 text-sm text-[#F2F6F4] placeholder:text-[#687E73]"
            />
            <div className="error-msg">Please enter at least 3 characters.</div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[#7D9388]">
              Press <kbd className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5">Enter</kbd>{' '}
              to send,{' '}
              <kbd className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5">
                Shift+Enter
              </kbd>{' '}
              for new line.
            </span>
            <button
              type="submit"
              disabled={loading || question.trim().length < 3}
              className="inline-flex items-center gap-2 rounded-xl bg-[#34D399] px-5 py-2.5 text-sm font-bold text-[#062118] transition hover:bg-[#6EE7B7] disabled:opacity-50"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>{loading ? 'Analyzing…' : 'Ask VayuAI'}</span>
            </button>
          </div>
        </form>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-[#F87171]/40 bg-[#450A0A]/60 p-4 text-sm text-[#FECACA]"
        >
          {error}
        </div>
      )}

      {response && (
        <section
          aria-live="polite"
          className="space-y-4 rounded-3xl border border-white/10 bg-[#111B18] p-6 shadow-[0_20px_50px_rgba(0,0,0,0.35)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-3">
            <h3 className="font-display text-base font-bold text-[#F2F6F4]">
              Personalized Guidance
            </h3>
            <span className="rounded-full bg-white/8 px-3 py-0.5 text-xs font-medium text-[#A7F3D0]">
              {response.mode === 'gemini_live'
                ? `Gemini API (${response.model})`
                : 'Grounded Local Advisor'}
            </span>
          </div>

          <p className="text-sm leading-relaxed text-[#D6E2DC]">{response.answer}</p>

          <div className="grid gap-3 md:grid-cols-2">
            {response.recommendations.map((rec, idx) => (
              <article
                key={`${rec.title}-${idx}`}
                className="rounded-2xl border border-white/10 bg-[#0B1210] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-[#F2F6F4]">{rec.title}</h4>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      rec.priority === 'high'
                        ? 'bg-[#F87171]/20 text-[#FCA5A5]'
                        : 'bg-[#34D399]/15 text-[#6EE7B7]'
                    }`}
                  >
                    {rec.priority}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#D6E2DC]">{rec.action}</p>
                <p className="mt-2.5 border-t border-white/8 pt-2 text-xs text-[#8CA196]">
                  <strong className="text-[#A7F3D0]">Why it matters:</strong> {rec.why_it_matters}
                </p>
              </article>
            ))}
          </div>

          <p className="text-xs text-[#7D9388]">{response.disclaimer}</p>
        </section>
      )}
    </div>
  );
}
