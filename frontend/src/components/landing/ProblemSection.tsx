import { motion, useReducedMotion } from "framer-motion";
import { Activity, Camera, GitMerge, Sparkles } from "lucide-react";

const CAPABILITIES = [
  {
    index: "01",
    keyword: "PREDICT",
    description: "AI-powered accident severity estimation.",
    icon: Activity,
  },
  {
    index: "02",
    keyword: "VISUALISE",
    description: "Accident-scene, road-hazard and vehicle-damage analysis.",
    icon: Camera,
  },
  {
    index: "03",
    keyword: "EXPLAIN",
    description: "SHAP and Grad-CAM-based model explanations.",
    icon: Sparkles,
  },
  {
    index: "04",
    keyword: "CONNECT",
    description: "Combining structured accident data and visual evidence.",
    icon: GitMerge,
  },
] as const;

export function ProblemSection() {
  const reduceMotion = useReducedMotion();

  return (
    <section
      id="problem"
      className="border-t border-[#243A4E]/70 bg-[#0D151D] py-24 lg:py-32"
    >
      <div className="mx-auto max-w-7xl px-4 lg:px-8">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.55 }}
          className="grid gap-12 lg:grid-cols-12 lg:items-end"
        >
          <div className="lg:col-span-7">
            <div className="text-xs font-semibold tracking-[0.2em] uppercase text-[#E04F45]">
              01 / The Problem
            </div>
            <h2 className="mt-4 text-3xl font-bold leading-tight tracking-tight text-[#F2F4F5] sm:text-5xl">
              Road incidents are complex.
              <br />
              Understanding them shouldn&apos;t be.
            </h2>
          </div>

          <div className="space-y-5 text-sm leading-relaxed text-[#9FB0BF] lg:col-span-5 sm:text-base">
            <p>
              Road accident analysis involves multiple contributing conditions, including road characteristics,
              environmental factors, traffic conditions and vehicle-related information.
            </p>
            <p>
              Traditional analysis may struggle to communicate complex patterns and visual evidence in an
              accessible way. RoadSafe combines data-driven prediction with visual analysis and explainable
              AI to help explore these patterns.
            </p>
          </div>
        </motion.div>

        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.5, delay: reduceMotion ? 0 : 0.1 }}
          className="mt-16 border-t border-[#243A4E]/80 pt-12 lg:mt-20 lg:pt-14"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#E04F45]">
                Unified Investigation Workflow
              </div>
              <h3 className="mt-2 text-2xl font-semibold tracking-tight text-[#F2F4F5] sm:text-3xl">
                Beyond the prediction. Understand the incident.
              </h3>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
            {CAPABILITIES.map((cap, idx) => {
              const Icon = cap.icon;
              return (
                <motion.article
                  key={cap.keyword}
                  initial={reduceMotion ? false : { opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-40px" }}
                  transition={{
                    duration: 0.45,
                    delay: reduceMotion ? 0 : idx * 0.08,
                  }}
                  className="group relative flex flex-col justify-between rounded-xl border border-[#243A4E] bg-[#14222E]/85 p-6 transition-colors duration-200 hover:border-[#E04F45]/60 hover:bg-[#14222E]"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-medium tracking-widest text-[#9FB0BF]/75">
                        {cap.index}
                      </span>
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E04F45]/25 bg-[#E04F45]/10 text-[#E04F45] transition-transform duration-200 group-hover:scale-105">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </div>
                    <h4 className="mt-6 text-sm font-bold tracking-[0.14em] uppercase text-[#F2F4F5]">
                      {cap.keyword}
                    </h4>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#9FB0BF]">
                      {cap.description}
                    </p>
                  </div>

                  <div
                    className="mt-6 h-0.5 w-8 rounded-full bg-[#E04F45]/50 transition-all duration-300 group-hover:w-14 group-hover:bg-[#E04F45]"
                    aria-hidden="true"
                  />
                </motion.article>
              );
            })}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
