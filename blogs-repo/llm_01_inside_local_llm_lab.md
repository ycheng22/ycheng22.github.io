---
title: '[LLM 01] Inside local-llm-lab: what 420 impossible tasks taught us about training a small model'
description: 'A guided tour of our local-llm-lab repo: a broken prompt, a lucky result, and then a fair test of five ways to teach a 2B model to write better code on free GPUs.'
date: '2026-12-30'
tags: ['LLM', 'GRPO', 'LoRA', 'Python']
background: '/blogs-repo/images/local_llm_lab.png'
showBackground: true
pinned: false
numberOfLike: 0
author: 'Cheng'
---

We gave a small language model 420 Python exercises and four tries at each. Seven and a half hours later, [our notebook](https://github.com/ycheng22/local-llm-lab/blob/main/notebooks/mining_complex.ipynb) printed this:

```text
Mining complete!
{
  "solved": 0,
  "borderline": 0,
  "hard": 0,
  "impossible": 420
}
```

Not one task solved. This was the same model that had just scored 100% on our own test. We wrote it down as a discovery: a model with 2 billion parameters is simply too small for real coding tasks.

We were wrong. The model was fine. One sentence was missing from our prompt.

That is a fair summary of **local-llm-lab**. We kept asking one question: *how much better can a small model get at writing code, on hardware that costs nothing extra?* And we answered it three times. The first answer was a bug. The second was partly luck. The third is the one we trust.

This post is the guided tour of all three rounds, including the parts that went wrong, because that is where most of the learning happened. **Round 3, in the repo's [kaggle_v2](https://github.com/ycheng22/local-llm-lab/blob/main/kaggle_v2/README.md) folder, is our current code.** The first two rounds are the history that led to it. You don't need a GPU, and you don't need to run anything.

<picture><source media="(max-width: 900px)" srcset="/blogs-repo/images/local_llm_lab/journey-phone.svg"><img src="/blogs-repo/images/local_llm_lab/journey.svg" alt="The lab in three rounds. Round 1, one graphics card, 8 local notebooks: train on toy tasks and get 100% correct, practice for 45 hours with nothing left to learn, try real tasks and solve 0 of 420. Round 2, free cloud GPUs, 23 Kaggle notebooks: fix the prompt and go from 2.9% to 40.6%, practice with tests for plus 17.9 points, try to break the result and end at plus 14.8 with 5 flaws found. Round 3, start again, 40 Kaggle notebooks: build a fair test with 22 frozen runs, try five ways to teach, each tested once, and combine the best for 43.0% to 53.5%"></picture>

**Contents:**

- [Round 1: One graphics card and a perfect score](#round-1-one-graphics-card-and-a-perfect-score)
- [Round 2: A result too good to keep](#round-2-a-result-too-good-to-keep)
- [Round 3: The same question, asked properly](#round-3-the-same-question-asked-properly)
- [What three rounds taught us](#what-three-rounds-taught-us)
- [The libraries and tools behind it](#the-libraries-and-tools-behind-it)
- [Cheatsheet: every term in one place](#cheatsheet-every-term-in-one-place)

*Every number comes from the outputs, logs and reports saved in the repo. The three rounds use different tasks, prompts and graders, so compare scores within a round, never across rounds.*

## Round 1: One graphics card and a perfect score

### Can you train a language model on a gaming GPU?

Yes, and it is less exotic than it sounds. Our student is **Qwen3.5-2B**, and our first machine was a desktop with an 8 GB RTX 2060 SUPER. Two tricks make the model fit:

- **Quantization** stores each weight in 4 bits instead of 16, so the model takes far less memory.
- **LoRA** leaves the original weights alone and trains small add-on matrices instead.

[The training notebook](https://github.com/ycheng22/local-llm-lab/blob/main/notebooks/sft_evaluation.ipynb) shows how small those add-ons are:

```text
trainable params: 10,911,744
|| all params: 1,892,736,832
|| trainable%: 0.5765
```

We taught it with **supervised fine-tuning (SFT)**: show the model a task and a good solution, and train it to reproduce the solution. We generated 5,000 little tasks, trained for three hours, and never used more than 4 GB of memory. Then we gave it 100 tasks of the same kind. It got **100%**.

### Can it get better by practicing?

Copying solutions only goes so far. The other way to learn is to try, check and adjust. For code this is wonderfully natural, because a program can be checked by running it.

The method is called **GRPO**. The model writes a group of answers to the same task (four in our first rounds, eight in the last), we run the unit tests on each one, and the answers that beat their group's average become a little more likely next time:

<picture><source media="(max-width: 900px)" srcset="/blogs-repo/images/local_llm_lab/grpo-loop-phone.svg"><img src="/blogs-repo/images/local_llm_lab/grpo-loop.svg" alt="The GRPO loop. Take one coding task with one example test. The model writes 8 answers. Each one runs against the unit tests in a sandbox and gets 1 for a pass or 0 for a fail. Each answer is compared with the group's average. The model is adjusted so that passing answers become more likely, and the loop repeats with the next task"></picture>

We let [the notebook](https://github.com/ycheng22/local-llm-lab/blob/main/notebooks/grpo_training.ipynb) run for about 45 hours. Here are four lines of its log:

```text
step    loss     reward
  40    0.2148   0.9250
 260    0.0000   1.0000
 520    0.0000   1.0000
3360    0.0000   1.0000
```

A reward of 1.0 looks like success. It is really a sign that learning has stopped. When all the answers in a group pass, none of them is better than average, so there is nothing to learn. We later found out why: our 5,000 tasks came from only four templates (add two numbers, reverse a string, sum a list, spot a palindrome), and the *untrained* model already scored 99.6% on our test.

**A test that everyone passes measures nothing.**

### So what happens on real tasks?

We switched to **MBPP**, a public set of short Python exercises written by people. That is where the 420 "impossible" tasks came from.

We tried to rescue the situation. With [16 tries per task](https://github.com/ycheng22/local-llm-lab/blob/main/notebooks/search_complex.ipynb) instead of one, the model solved 10% of a 100-task sample. As [an agent](https://github.com/ycheng22/local-llm-lab/blob/main/notebooks/agent_evaluation.ipynb) that could run the tests and fix its own code, it solved 4 tasks out of 20, and we later noticed that it could peek at the hidden tests. A [model twice the size](https://github.com/ycheng22/local-llm-lab/blob/main/notebooks/agent_evaluation_4b.ipynb) solved 6.

| Round 1 in short |
|---|
| **What we believed:** A 2B model can't handle real coding tasks. |
| **What was true:** We had never told it what to call the function. |

## Round 2: A result too good to keep

### What was wrong with the prompt?

For round 2 we moved to Kaggle, which lends out two T4 GPUs for free, and began by checking everything we had taken for granted. Here is one of the prompts:

> Write a function to check if the given integer is a prime number.

And here is how the tests checked the answer: `prime_num(13)`. The model wrote a perfectly reasonable function called `is_prime`, the tests looked for `prime_num`, and the answer was marked wrong. **84% of the failures were a name the tests couldn't find.**

[Notebook 03](https://github.com/ycheng22/local-llm-lab/blob/main/kaggle/kernels/03-baseline-evaluation/03_baseline_evaluation.ipynb) added one line to every prompt, an example such as `assert prime_num(13) == True`, and ran the same 100 tasks again:

| Untrained model | One try | Any of 8 |
|---|---|---|
| Old prompt | 2.9% | 7.0% |
| With one example | **40.6%** | **69.0%** |

No training was involved. **You never measure a model alone. You measure the model and the prompt together.**

"One try" is the score we use from here on. Its proper name is **Pass@1**: the share of single answers that pass every test.

### Does practice beat copying?

Now there was a real score to improve. [Fine-tuning on 256 human-written solutions](https://github.com/ycheng22/local-llm-lab/blob/main/kaggle/kernels/04-sft-training/04_sft_training.ipynb) took ten minutes and did nothing we could detect. [GRPO on the same 256 tasks](https://github.com/ycheng22/local-llm-lab/blob/main/kaggle/kernels/06-grpo-training/06_grpo_training.ipynb) took a little over two hours, and did this:

| Model | Score |
|---|---|
| Untrained 2B | 40.6% |
| Copying human solutions (SFT) | 39.0% |
| Copying, then practice (GRPO) | 42.6% |
| **Practice alone (GRPO)** | **58.5%** |

Nearly 18 points, on free hardware, in under three hours. We had our headline. Then we did the most useful thing in the whole lab: we tried to break it.

### Does the result survive?

- **Was the first run lucky?** Yes. [Two more runs](https://github.com/ycheng22/local-llm-lab/blob/main/kaggle/kernels/x05-grpo-seeds/x05_grpo_seeds.ipynb) that differ only in the random seed gained 11.3 and 15.1 points. The fair number is **+14.8**.
- **Did it only memorize function names?** No. With [every function renamed](https://github.com/ycheng22/local-llm-lab/blob/main/kaggle/kernels/x07-robustness/x07_robustness.ipynb), it still gained 13.0.
- **Is it better at coding in general?** We couldn't show it. On [HumanEval](https://github.com/ycheng22/local-llm-lab/blob/main/kaggle/kernels/x02-humaneval-ood/x02_humaneval_ood.ipynb), a different set of problems, the gain was 2.4 points, too small to tell from zero.
- **Do hand-picked tasks teach more?** No. [97 tasks chosen](https://github.com/ycheng22/local-llm-lab/blob/main/kaggle/kernels/x06-grpo-mining-ablation/x06_grpo_mining_ablation.ipynb) because the model sometimes solves them did no better than 97 random ones.
- **Could we skip training and just try more often?** Partly. [Four tries](https://github.com/ycheng22/local-llm-lab/blob/main/kaggle/kernels/09b-test-time-scaling-base/09b_test_time_scaling_base.ipynb) by the untrained model, filtered with the example test, matched one try by the trained model.
- **Does running the tests itself help?** Not at this size. As [an agent](https://github.com/ycheng22/local-llm-lab/blob/main/kaggle/kernels/10-agent-evaluation-2b/10_agent_evaluation_2b.ipynb) with tools, the 2B did about as well as without them.

This is a very different story from "+17.9". The gain was real, but smaller, and tied to one style of exercise.

### And who checks the checkers?

Before planning more experiments, we audited our own work. Five flaws turned up, and each one could change a conclusion:

| Flaw | Why it matters |
|---|---|
| The 4B model was "thinking" before it answered. The 2B wasn't. | Every "bigger or better trained?" comparison mixed two things. |
| The model's code ran in the same process as its tests. | A program could fake a pass. We never saw one do it. |
| Only 100 test tasks. | Differences under about 6 points were invisible. |
| One run for most experiments. | Luck and skill look the same. |
| No gain on HumanEval, and a weakly tuned SFT run to compare against. | We couldn't claim general progress. |

| Round 2 in short |
|---|
| **What we believed:** GRPO adds 18 points. |
| **What was true:** It adds something. Our setup couldn't say how much, or whether it travels. |

So we closed round 2, kept its records, and started again.

## Round 3: The same question, asked properly

Round 3 is one planned study, and its folder, `kaggle_v2`, is the latest version of the lab. It ran in the first week of December 2026 and took 47.5 GPU hours on Kaggle's free T4s. The plan came first, and the rules were simple:

- **Lock the exam away.** The test sets were frozen before any training. Every decision used a separate practice set.
- **Say what you will compare.** Five comparisons were written down before the first run.
- **Run it three times.** The main methods get three random seeds, and a claim needs all three to agree.
- **Open the exam once.** All 22 trained models were recorded, with fingerprints of their files, before anyone looked at a test score.

<picture><source media="(max-width: 900px)" srcset="/blogs-repo/images/local_llm_lab/v2-flow-phone.svg"><img src="/blogs-repo/images/local_llm_lab/v2-flow.svg" alt="The round 3 plan. Frozen data leads to baselines for the 2B and 4B, with thinking on and off, and then to a gate that approves the 4B as teacher. From there: GRPO and mining on code, called R1 and M1. Copying, called S1, S2 and D1, with DPO as P1, and the best of these followed by GRPO, called C1. And the finance experiments, F1 to F3 and K0 to K3. All of them end in one frozen test with configurations hashed first, and then the report"></picture>

*The short codes in the diagram are the lab's names for each experiment. The cheatsheet has them all.*

### Can the grader be fooled?

In this lab the test runner decides everything: the score, the reward, and which answers are good enough to learn from. A model that is rewarded for passing will find any way to pass, including the wrong ones. So the grader came first.

<picture><source media="(max-width: 900px)" srcset="/blogs-repo/images/local_llm_lab/verifier-phone.svg"><img src="/blogs-repo/images/local_llm_lab/verifier.svg" alt="The round 3 grader. The parent process takes the model's answer and extracts the code. The code and the inputs for each call go to a sandboxed child process, which runs as a powerless user with resource limits and an audit hook. The child sends back one JSON line of results per call. The expected values never leave the parent, which decodes the results, compares them and gives a verdict of 0 or 1"></picture>

The trick is the red dashed line. The program being tested receives only the inputs. **It never sees the expected answers**, so printing "ALL TESTS PASSED" or quitting early gains nothing. We then attacked it on purpose with 29 cheats: fake success messages, endless loops, memory bombs, reading the test file. All 29 failed, and every notebook runs them again before it starts.

### Should a small model think first?

Some models can write out their reasoning before they answer. That sounds like a free upgrade, so [we measured it](https://github.com/ycheng22/local-llm-lab/blob/main/kaggle_v2/kernels/v2-g01-baselines/v2_g01_baselines.ipynb) on 120 practice tasks:

| Model | Direct answer | Thinking first |
|---|---|---|
| 2B | **48.2%** | 36.5% |
| 4B | 66.8% | **71.9%** |

It hurt the small one. A third of the time, the 2B was still thinking when it ran out of room, and it never got to the answer. On the final test, thinking made no difference to the 2B at all. The table also gave us a teacher: the 4B, answering directly, was well ahead.

### If the model copies, whose answers should it copy?

This is the cleanest experiment in the lab. We took 1,754 tasks and trained the same model on them in three ways. Only the author of the answers changed. Here is one task, *count the odd numbers in a list*, as each author solved it (self-tests trimmed):

```python
# 1. A human
def count_odd(array_nums):
   count_odd = len(list(filter(lambda x: (x%2 != 0) , array_nums)))
   return count_odd

# 2. The 2B itself
def count_odd(lst):
    return sum(1 for x in lst if x % 2 != 0)

# 3. The 4B
count_odd = lambda lst: sum(1 for x in lst if x % 2 != 0)
```

All three are correct, and the two model answers had to pass the tests to be used. They did not teach equally well:

| Answers from | Score | Gain |
|---|---|---|
| (untrained) | 43.0% | |
| Humans | 40.3% | -2.7 |
| The 2B itself | 48.9% | +6.0 |
| **The 4B** | **52.1%** | **+9.2** |

Compare the second and third rows. Studying the official solutions didn't help, and studying *its own* good answers did. Our best explanation is style: the human answers are short and quirky, and copying them pulls the model away from the way it already solves problems. Learning from a bigger model's checked answers is called **distillation**, and it worked best.

### Is it better to compare answers or to practice?

Two methods learn from the model's own successes and failures. **DPO** studies a fixed set of pairs: this answer passed, that one failed, prefer the first. **GRPO** keeps writing fresh answers and testing them.

Same raw material, opposite results. GRPO gained 7.7 points, and all three runs landed within half a point of each other. Our single, untuned DPO run lost 12.9. Its answers rambled on until they hit the length limit, and you can see the damage in broken syntax:

![What happened to every answer on the final test. Untrained: 43% pass, 23% wrong answer, 3% broken syntax. Human solutions: 40% pass, 38% wrong answer. The 4B's passes: 52% pass, 13% wrong answer, 24% fail their own test. GRPO: 51% pass, 23% wrong answer. DPO: 30% pass, 42% broken syntax. Finance template: 29% pass, 36% broken syntax](/blogs-repo/images/local_llm_lab/failure-mix.svg)

DPO can work, and one run doesn't prove otherwise. But its pairs never change, so nothing stopped the drift. GRPO tests its answers on every step, so nonsense is punished right away.

The chart shows something else too. **Training changes how a model fails, not just how often.** The model that copied the 4B picked up its habit of adding a small self-test under each function, and now many of its wrong answers fail their own test.

### Do the gains add up?

Yes, partly. We took the model that had copied the 4B and let it practice with GRPO. That is the best 2B in the lab:

![Share of answers that pass every hidden test. Preference pairs 30.1%, human solutions 40.3%, untrained 2B 43.0%, its own passing answers 48.9%, GRPO on picked tasks 49.8%, GRPO on all tasks 50.7%, the 4B's passing answers 52.1%, copying the 4B and then GRPO 53.5%, the 4B itself 63.4%](/blogs-repo/images/local_llm_lab/scoreboard.svg)

From **43.0% to 53.5%** closes about half of the gap to a model twice its size. This time the gain travels: on HumanEval+, which nobody trained on, the models that learned from tested answers or rewards gained about 5 points.

We also gave hand-picked tasks a second chance, now with three runs. On the practice set they looked 0.6 points better. On the final test they were 0.9 points worse, which is no difference at all. Had we stopped at the practice set, we would have announced a win that wasn't there.

### Did it learn to cheat?

It is a fair question to ask of any model trained on rewards. During practice, each task had about nine tests. The final exam uses about 108 inputs per task. A model that only learned to please the small tests would stumble on the big ones.

| Model | Passes the example, fails the exam |
|---|---|
| Untrained 2B | 13.3% |
| After GRPO | 14.5% |
| Best 2B | 13.2% |

No real change, and answers that simply hard-code the expected value stayed at or below 0.3% in all three. We found no sign of cheating.

### Does any of this work outside code?

To find out, we moved to **FinQA**: read a page of a company report, then calculate a number. The reward is just as blunt. The answer is right if it is within 1%.

| Trained on | FinQA | Code |
|---|---|---|
| (untrained) | 64.8% | 43.0% |
| Rigid templates | **75.2%** | **29.3%** |
| 4B explanations | 73.4% | 43.2% |
| GRPO | 67.8% | 44.2% |

The first trained row is the most important warning in this post. Those step-by-step templates gave the best finance score, as good as the 4B, and wrecked the model's coding. It had learned the template so well that it leaked into everything. The 4B's natural explanations taught almost as much and broke nothing. **If you only test the skill you trained, you will never see what you lost.**

We had one more plan, a quiz on lending regulations, with questions written by the 4B. We had decided in advance to drop it if more than 10% of the questions were bad. A check of 50, done by an AI model against the source text, found 7 bad ones, or 14%. We dropped the quiz and reported no score.

### What was worth the GPU time?

![Points gained against GPU hours for one model. DPO loses 12.9 points for 0.8 hours. Human solutions lose 2.7 for 2.0. GRPO gains 7.7 for 1.3. GRPO on picked tasks gains 6.8 for 1.6. Own passing answers gain 6.0 for 2.2. The 4B's passing answers gain 9.2 for 3.4. The 4B's answers followed by GRPO gain 10.5 for 4.8](/blogs-repo/images/local_llm_lab/gain-vs-cost.svg)

GRPO on its own is the bargain: most of the gain for 1.3 GPU hours, with no teacher and no tuning. The best model costs almost four times as much for the last 2.8 points.

There is also a way to improve without any training. Ask for several answers and submit one that passes the example in the prompt:

![Accuracy by number of answers tried. Untrained model: 43.0% with one answer, 57.3% with eight. Best trained 2B: 53.5% with one, 64.4% with eight](/blogs-repo/images/local_llm_lab/train-or-sample.svg)

Eight tries lift the untrained model above every trained 2B that gets a single try. You pay for it on every question, though, while training is paid for once. The two also combine.

| Round 3 in short |
|---|
| **What we believe:** Copy a stronger model's *tested* answers, then practice against tests. Short on time? Just practice. |
| **How sure we are:** Four of the five comparisons we wrote down in advance held up, in all three runs each. The fifth, that human solutions help or hurt, stayed open. |

## What three rounds taught us

1. **Suspect the setup before the model.** One missing line in a prompt was worth more than any training run we did.
2. **A perfect score is a warning.** If everything passes, the test has stopped working.
3. **Run it again before you believe it.** Our first big result was the luckiest of three.
4. **Teach with answers that were checked.** Where an answer comes from mattered more than how many we had.
5. **Look for what you broke.** The best finance model was the worst programmer.

It is still a small study: one family of models, modest training budgets, and public exercises the model may have seen before. The repo lists the limits next to the results.

## The libraries and tools behind it

Each one arrives when the story needs it. Seven were there from round 1:

- **PyTorch** runs all the training.
- **Transformers** loads the model and writes the answers.
- **PEFT** adds the small LoRA add-ons.
- **bitsandbytes** shrinks the weights to 4 bits, to fit an 8 GB card.
- **TRL** brings ready-made trainers for SFT and GRPO.
- **Pydantic** keeps every task in one strict format.
- **Docker** gives generated code a sealed box to run in.

Round 2 added **Kaggle** for its free GPUs and **NumPy** for the confidence intervals. Round 3 added **vLLM**, which writes answers about six times faster.

If you want to go deeper, the repo is [local-llm-lab on GitHub](https://github.com/ycheng22/local-llm-lab). Start with the [beginner's guide to round 3](https://github.com/ycheng22/local-llm-lab/blob/main/kaggle_v2/README.md), which links every step to its code. The plan and grader diagrams in this post come from the lab, adapted for light and dark screens and for phones, and the charts are drawn from its saved results. The lab's diagrams were made with [Archify](https://github.com/tt-a1i/archify).

## Cheatsheet: every term in one place

Every term and technique from the notebooks, grouped by topic. The number is the round where each one first matters.

### The basics

- **LLM (large language model):** a model that writes text, or code, by predicting what comes next. *(1)*
- **Parameters (2B, 4B):** the numbers a model learns. Our student has about 2 billion, our teacher about 4 billion. *(1)*
- **Qwen3.5:** the open model family we use. The 2B is the student and the 4B is the teacher. *(1)*
- **Token:** the small piece of text a model reads and writes. *(1)*
- **Base model:** the model as downloaded, before our training. The post calls it "untrained". *(1)*
- **Post-training:** extra training that improves a finished model at one skill. Everything in this lab is post-training. *(1)*
- **Checkpoint:** a saved copy of a model, or of its add-ons, at one point in training. *(1)*
- **Parent checkpoint:** the model a run started from. Every result records it. *(1)*
- **Prompt and completion:** what we send the model, and what it writes back. *(1)*
- **Chat template:** the exact layout of system, user and assistant messages that the model expects. *(1)*
- **Logits and log-probabilities:** the raw score the model gives every possible next token, and the same score as the logarithm of a probability. *(2)*
- **Thinking mode:** the model writes out its reasoning before the answer. It can be switched on or off. *(3)*

### Fitting training on a small GPU

- **GPU and CPU:** the graphics card, which does the training, and the ordinary processor, which we use for grading. *(1)*
- **VRAM:** the memory on the graphics card. It is usually the first limit you hit. *(1)*
- **LoRA (low-rank adaptation):** freeze the model and train small add-on matrices instead. *(1)*
- **Adapter:** the file with those add-ons. Ours touch well under 1% of the parameters. *(1)*
- **Rank (r):** the size of the add-ons. We use r = 16. *(1)*
- **Merging:** folding an adapter into the model's weights, which makes generation faster. *(2)*
- **Quantization (4-bit, NF4):** storing weights with fewer bits to save memory. *(1)*
- **QLoRA:** LoRA on top of a 4-bit model. This is how round 1 fits in 8 GB. *(1)*
- **fp16, bf16 and fp32:** number formats with 16 or 32 bits. A T4 has no native bf16, so fp16 was over twice as fast there. *(2)*
- **Loss scaling:** multiplying the loss so that tiny fp16 numbers don't vanish. If the scale starts too high, the first updates are skipped. *(3)*
- **Gradient checkpointing:** recomputing some values instead of storing them. Slower, but it needs less memory. *(1)*
- **Gradient accumulation:** adding up several small batches before one update, to imitate a bigger batch. *(1)*
- **Out of memory (OOM):** the job needs more VRAM than the card has, and stops. *(2)*
- **KV cache:** what the model remembers of the text so far while writing. It takes memory too. *(2)*

### Training vocabulary

- **Loss:** a number for how far the model is from the target. Training pushes it down. *(1)*
- **Epoch, step and batch:** one pass over the data, one update of the model, and the examples used for that update. *(1)*
- **Learning rate:** how big each update is. *(1)*
- **Warmup and cosine schedule:** start with small updates, then shrink them smoothly toward the end. *(3)*
- **Gradient norm:** the size of an update. A value that isn't a number means the update was lost. *(3)*
- **Early stopping:** ending a run before its planned length. *(1)*
- **Overfitting:** learning the training examples so closely that new ones suffer. *(2)*

### Teaching by example

- **SFT (supervised fine-tuning):** show a task and a good answer, and train the model to reproduce the answer. *(1)*
- **Reference solution:** the official answer that comes with a dataset. *(1)*
- **Completion-only loss:** train on the answer and ignore the prompt. *(3)*
- **RFT (rejection-sampling fine-tuning):** let the model answer many times, keep what passes the tests, and train on that. *(3)*
- **Distillation:** a smaller model learns from a bigger one. *(3)*
- **Teacher and student:** the bigger model and the smaller one in distillation. *(3)*
- **Sequence distillation:** the student trains on answers that the teacher wrote. This is our version. *(3)*
- **On-policy distillation:** the teacher scores the student's own words, token by token. It didn't fit on a T4, so we dropped it. *(3)*
- **DPO (direct preference optimization):** learn from pairs of answers, one good and one bad. *(3)*
- **Preference pair:** one such pair. Ours are a passing and a failing answer to the same task. *(3)*
- **DPO margin:** how much more likely the good answer is than the bad one. Ours grew while both became unlikely. *(3)*
- **Continued pre-training:** training on raw text instead of questions and answers. *(3)*
- **Rationale:** the worked steps that lead to an answer. *(3)*

### Teaching by practice

- **RL (reinforcement learning):** try something, get a score, and do more of what scored well. *(1)*
- **RLVR (RL with verifiable rewards):** RL in which a program, not a person, gives the score. *(1)*
- **GRPO (group relative policy optimization):** write a group of answers, score them, and favor those above the group's average. *(1)*
- **Value network:** a second model that predicts scores in older RL methods. GRPO doesn't need one. *(2)*
- **Group size (G):** answers per task and step. We used 4 in rounds 1 and 2, and 8 in round 3. *(1)*
- **Rollout:** one answer the model writes during practice. *(2)*
- **Reward:** the score for one answer. *(1)*
- **Binary reward:** 1 if every test passes, 0 if not. We add nothing else. *(1)*
- **Reward variance:** how much the scores in a group differ. All passes or all fails means zero, and nothing to learn. *(2)*
- **Reward hacking:** getting the reward without doing the task. *(3)*
- **Hard-example mining:** finding the tasks a model solves only sometimes and training on those. *(1)*
- **Solved, borderline, hard and impossible:** our mining labels, from the number of passes in four tries. *(1)*
- **Learnable tasks:** the 97 tasks that the untrained model solved 1 to 3 times out of 4. *(2)*

### Writing answers

- **Inference:** using a model to write answers, without training it. *(1)*
- **Sampling:** picking each next token with some chance, so that every try can differ. *(1)*
- **Temperature:** how adventurous that choice is. We mostly use 0.7. *(1)*
- **Top-p:** choose only among the most likely tokens that together reach a set probability, here 0.9. *(1)*
- **Greedy decoding:** always take the most likely token. *(2)*
- **Token cap:** the longest answer we allow. In round 3 that is 512 tokens, or 2,048 with thinking. *(2)*
- **Truncation:** an answer cut off by the cap. For code, that nearly always means a fail. *(2)*
- **Thinking loop:** a model that repeats itself while reasoning and never reaches an answer. *(3)*
- **Test-time scaling:** spending more compute when answering instead of when training. *(1)*
- **Best-of-N:** ask for N answers and count the task as solved if any passes. *(1)*
- **Visible-test selection:** submit an answer that passes the example shown in the prompt. Unlike best-of-N, you can do this in real use. *(2)*
- **Oracle:** a perfect judge that knows which answer is right. It shows the ceiling, not something you can ship. *(2)*
- **False friend:** an answer that passes the example and fails the hidden tests. *(2)*
- **Throughput:** tokens or answers per second. *(2)*
- **Latency:** how long one answer takes. *(1)*
- **Batching:** writing many answers at the same time. *(2)*
- **Padding and parity check:** short prompts are filled up to equal length in a batch, so we checked that batched answers get the same verdicts as single ones. *(3)*
- **vLLM:** a fast engine for writing answers. *(3)*

### Agents

- **Agent:** a model that works in steps and can use tools. *(1)*
- **Single-shot:** one answer, with no tools and no second chance. This is what we compare agents with. *(2)*
- **ReAct loop:** think, act, read the result, repeat. *(1)*
- **Tools:** the actions on offer. Ours read a file, write a file, run the tests, and submit. *(1)*
- **Recovery rate:** the share of first failures that the agent goes on to fix. *(1)*
- **Steps to success:** how many actions a solved task took on average. *(1)*
- **Hidden-test leak:** our first agent could see the hidden tests. We fixed it in round 2. *(2)*

### Checking code

- **Unit test:** a call with a known correct result, such as `prime_num(13) == True`. *(1)*
- **Visible and hidden tests:** the example shown in the prompt, and the tests used for grading. *(1)*
- **Verifier:** the program that runs an answer against the tests and gives the verdict. *(1)*
- **Sandbox:** a closed-off place to run code that you don't trust. *(1)*
- **Container (Docker):** the sandbox we used in round 1. *(1)*
- **Child process:** a separate program started for one answer, so that it can't touch the grader. *(2)*
- **Resource limits and timeout:** caps on memory, processor time and waiting. *(1)*
- **Audit hook:** a Python feature that lets us block file, network and process access. *(3)*
- **Unprivileged user:** the child runs as `nobody`, an account that can do almost nothing. *(3)*
- **Attack suite:** 29 programs that try to cheat the verifier, plus 12 honest ones that must pass. *(3)*
- **Self-test:** an `assert` that the model adds under its own function. *(3)*
- **Failure mix:** counting wrong answers by type: wrong result, crash, wrong name, broken syntax, timeout. *(2)*
- **Function-only score:** a second grading that ignores the model's self-tests. It hardly changed anything. *(3)*

### Scores and statistics

- **Pass@1:** the share of single answers that pass every test. This is our main score. *(1)*
- **Pass@k:** the chance that at least one of k answers passes. *(1)*
- **Percentage point (pt):** the plain difference between two percentages. From 43.0% to 53.5% is 10.5 points. *(2)*
- **Baseline:** the score before any change, which everything else is compared with. *(1)*
- **Regression check:** running an old, easy test again to be sure nothing broke. *(2)*
- **Saturated benchmark:** a test so easy that every model gets full marks. *(2)*
- **Seed:** the number that fixes the randomness of a run. We use 42, 43 and 44. *(2)*
- **Standard deviation:** how much results spread around their average. *(2)*
- **Confidence interval (95% CI):** the range that probably holds the true value. If it includes zero, we don't claim a gain. *(2)*
- **Paired bootstrap:** compare two models on the same tasks, resample those tasks thousands of times, and read off the interval. *(2)*
- **p-value:** how surprising a result would be if there were no real difference. *(3)*
- **Holm correction:** a stricter bar when you test several claims at once, because one of them may win by luck. *(3)*
- **Diversity:** how many different programs the model writes for one task. Training lowered it. *(3)*

### Fair experiments

- **Train, dev and test sets:** for learning, for making choices, and for the final exam. *(1)*
- **Held-out, frozen test set:** tasks kept away from training that nobody may edit, or tune on. *(1)*
- **Hash and manifest:** a fingerprint of each file, and the list of them, to prove that nothing changed. *(2)*
- **Data leakage:** test material that slips into training. We removed it by exact text, function name and shared phrases. *(2)*
- **13-gram overlap:** 13 words in a row that appear in both sets, a sign of copied text. *(3)*
- **Contamination:** the public tests may have been in the model's original training data. We can't rule it out, so we measure changes. *(3)*
- **Pre-registration:** writing down what you will compare before you see any result. *(2)*
- **Gate:** a measured go or no-go check before spending more GPU time. *(3)*
- **Smoke test:** a very short run that shows whether something works, and how long the real one will take. *(2)*
- **Ablation:** change one ingredient to see whether it matters. *(1)*
- **Confound:** a second difference that spoils a comparison, such as thinking on for one model and off for the other. *(2)*
- **Arm:** one version of the experiment. *(2)*
- **Freeze:** recording all 22 trained models before opening the exam. *(3)*
- **In and out of distribution (OOD):** a test like the training data, and one from a different source that shows whether a gain travels. *(1)*
- **Transfer:** whether a skill carries over to such a test. *(2)*
- **Forgetting:** getting worse at one skill while learning another. *(3)*
- **Null result:** no measurable effect. Worth reporting anyway. *(2)*

### The tests and datasets

- **Toy tasks:** our 5,000 generated exercises, from four templates. *(1)*
- **MBPP:** short, basic Python exercises with tests. *(1)*
- **HumanEval:** 164 hand-written Python problems from OpenAI. *(2)*
- **MBPP+ and HumanEval+:** the same kind of problems with many more tests, from the EvalPlus project. *(3)*
- **OpenCodeInstruct:** a large public set of coding tasks. We trained on a sample of 2,000. *(3)*
- **FinQA:** questions about company reports that need a calculation. *(3)*
- **TAT-QA:** a second set of finance questions, used to check transfer. *(3)*
- **Gold program:** FinQA's own recipe of calculation steps for each answer. *(3)*
- **1% tolerance:** a finance answer counts if it is within 1% of the right number. *(3)*

### The finance quiz we dropped

- **Regulations B, V and Z:** US rules on fair lending, credit reports and loan disclosures. *(3)*
- **Closed book:** answering from memory, with no text to look at. *(3)*
- **Retrieval (RAG):** finding the right passage first and putting it in the prompt. *(3)*
- **BM25:** classic keyword search, used here for retrieval. *(3)*
- **Options-only filter:** drop a multiple-choice question if a model can guess the answer without the passage. It removed 437 of ours. *(3)*

### Running on free GPUs

- **T4 x2:** the two 16 GB graphics cards in a free Kaggle session. *(2)*
- **GPU hour:** one hour of a Kaggle GPU session. Two jobs that share a session split its hours. *(2)*
- **Points per GPU hour:** the gain divided by the cost, including data and tuning. *(2)*
- **Offline wheels and cache:** packages and models downloaded once, so that later notebooks need no internet. *(2)*
- **Budget guard:** code that measures the first steps and stops a run that would take too long. *(2)*
- **Scoring twin:** a second notebook, without a GPU, that grades the answers. *(3)*
- **Notebook generator:** a script that writes the notebooks, so that every run can be rebuilt. *(2)*

### The short names in round 3

- **B0 to B3:** the untrained 2B and 4B, with and without thinking. *(3)*
- **S1, S2 and D1:** copying human solutions, the model's own passing answers, and the 4B's passing answers. *(3)*
- **D2:** on-policy distillation, dropped. *(3)*
- **P1:** DPO on pairs. *(3)*
- **R1 and M1:** GRPO on all tasks, and on picked tasks. *(3)*
- **C1:** D1 followed by GRPO, our best 2B. *(3)*
- **F0 to F3:** finance. Untrained, templates, the 4B's explanations, and GRPO. *(3)*
- **K0 to K3:** the regulation quiz, dropped. *(3)*
