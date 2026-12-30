---
title: '[vLLM 01] Inside hands-on-vLLM: how much real traffic can one gaming GPU serve?'
description: 'A guided tour of our vLLM lab. Sixteen experiments on an 8 GB gaming card, from a naive server to a measured service, and why a GPU with twice the memory did worse.'
date: '2026-12-30'
tags: ['vLLM', 'LLM Serving', 'Quantization', 'GPU']
background: '/blogs-repo/images/hands_on_vllm.png'
showBackground: true
pinned: false
numberOfLike: 0
author: 'Cheng'
---

Sixteen people are chatting with the same gaming PC. If the model sits behind the simplest possible server, the unluckiest of them wait a minute and a half for the first word. Put the same model on the same card behind vLLM, and almost everyone sees the first word in under a second.

That gap is where our hands-on-vLLM lab begins. The card is an RTX 2060 Super, a gaming GPU from 2019 with 8 GB of memory. The question we kept asking was a practical one: **how much real traffic can it serve, if the answers have to arrive on time?**

**vLLM** is an open-source engine for serving language models. This post is a guided tour of what we learned by pushing it on a small card: 16 experiments in five parts, where each part starts from the question the last one left open. You don't need a GPU to follow along.

<picture><source media="(max-width: 900px)" srcset="/blogs-repo/images/hands_on_vllm/series-map-phone.svg"><img src="/blogs-repo/images/hands_on_vllm/series-map.svg" alt="The lab in five parts. Part 1, why use an engine: 32 times the tokens of a naive server. Part 2, which settings pay off: seven settings, each with a price. Part 3, can a smarter model fit: a 4B model at 4 bits keeps 98.7 percent of the score. Part 4, how much traffic: it depends on the bursts. Part 5, would more GPU help: bigger memory, slower answers"></picture>

**Contents:**

- [First, what does "on time" mean?](#first-what-does-on-time-mean)
- [Part 1: Why not just call the model?](#part-1-why-not-just-call-the-model)
- [Part 2: Which settings are worth their price?](#part-2-which-settings-are-worth-their-price)
- [Part 3: Can a smarter model fit?](#part-3-can-a-smarter-model-fit)
- [Part 4: How much traffic can it really take?](#part-4-how-much-traffic-can-it-really-take)
- [Part 5: Would a bigger GPU help?](#part-5-would-a-bigger-gpu-help)
- [What the whole journey taught us](#what-the-whole-journey-taught-us)
- [The tools behind it](#the-tools-behind-it)
- [Cheatsheet: every term in one place](#cheatsheet-every-term-in-one-place)

*The numbers come from runs saved in the repo, made on December 8 and 9, 2026 with vLLM 0.32.0. Most settings were tried once, so read small differences as noise. vLLM moves fast (0.36 was out when we wrote this), so expect the ideas to last longer than the decimals.*

## First, what does "on time" mean?

A model answers in two phases. First it reads your whole prompt, which is called **prefill**. Then it writes the answer one **token** at a time, a token being a word or a piece of one. That second phase is called **decode**.

So a user feels three different waits:

![The life of one request. It waits, then prefill reads the prompt, then decode writes one token at a time. Time to first token runs from the start to the first token, the gap between tokens is measured during decode, and end to end covers everything](/blogs-repo/images/hands_on_vllm/request-life.svg)

We gave each wait a limit, for two kinds of work. **Chat** is a conversation. **Extraction** turns a made-up travel document, such as a hotel voucher, into tidy JSON.

| Limit | Chat | Extraction |
|---|---|---|
| First token | 0.5 s | 2 s |
| Gap between tokens | 60 ms | no limit |
| Whole answer | 16 s | 8 s |

A set of limits like this is a **service level objective (SLO)**. A test passes only when at least 95% of requests meet every limit that applies. The number we care about is **goodput**: answers per second that arrived on time. Late answers count for nothing.

## Part 1: Why not just call the model?

### What does an engine add?

The obvious way to serve a model is to load it with Hugging Face Transformers, call `generate()`, and put a web server in front. We built [exactly that](https://github.com/ycheng22/hands-on-vLLM/blob/main/docs/experiments/B1.md), then ran the [same model and the same chats on vLLM](https://github.com/ycheng22/hands-on-vLLM/blob/main/docs/experiments/B2.md) with nearly everything at its default. The model is Qwen3-1.7B, a small one with 1.7 billion parameters.

![Two charts against the number of simultaneous users. Output tokens per second: the naive server stays at 15, while vLLM climbs from 90 with one user to 478 with sixteen. Answers per second that met every limit: the naive server is at about zero, while vLLM climbs to 1.41 with eight users and falls to between 0.48 and 0.88 with sixteen](/blogs-repo/images/hands_on_vllm/naive-vs-vllm.svg)

The naive server makes 15 tokens a second no matter how many people are waiting. vLLM reaches 478, which is **32 times more**. The trick is called **continuous batching**:

![The naive server gives user 1 all its tokens, then user 2, then user 3, so user 3 waits eight steps. vLLM gives every active user one token in each step, and user 4 joins as soon as user 1 finishes](/blogs-repo/images/hands_on_vllm/batching.svg)

For every token, the GPU has to read all of the model's weights from its memory. The naive server pays for that read to serve one person. vLLM pays for it once and serves everybody in the batch.

Now look at the lower chart. Going from 8 to 16 users made more tokens and *fewer* punctual answers, because the first token started to arrive too late. If we had only measured tokens per second, we would have called that an improvement.

**Next question:** at 16 users, less than a third of vLLM's cache memory was in use. What is all that memory for?

### Where do 8 GB go?

While a model writes, it keeps notes on every token it has seen so far, so it doesn't have to read the conversation again. Those notes are the **KV cache**. Every running conversation needs its own, so the KV cache decides how many people fit on the card.

[We measured](https://github.com/ycheng22/hands-on-vLLM/blob/main/docs/experiments/M1.md) what is left for it:

![A bar showing 8 GiB of GPU memory. The Windows desktop takes about 1.0, the model weights 3.22, runtime overhead 0.27, working space 0.43, and the KV cache gets 2.48. A small part is left unused. 2.48 GiB holds 23,168 tokens at 112 KiB each](/blogs-repo/images/hands_on_vllm/memory-budget.svg)

You can work out the size on paper, and it matches the engine's own startup log almost exactly:

```text
key + value:       2
layers:         x 28
heads:          x  8
numbers each:   x 128
bytes each:     x  2
= 112 KiB for every token

2.48 GiB / 112 KiB = 23,218
vLLM's startup log = 23,168
```

vLLM hands this memory out in small blocks of 16 tokens, an idea called **PagedAttention**. A short chat takes a few blocks instead of reserving room for the longest possible one.

Two surprises. Allowing longer conversations didn't cost any memory: the pool stayed the same, and only the number of full-length conversations that fit went down, from 11 to fewer than 3. And when we asked for 90% of the card, vLLM refused to start, because the Windows desktop was already using a gigabyte.

*That second one depends on the version. Current releases [measure the free memory after warming up](https://docs.vllm.ai/en/stable/configuration/optimization/) instead of relying on a percentage you pick.*

**Next question:** we have a budget of about 23,000 tokens. Which settings are worth spending it on?

## Part 2: Which settings are worth their price?

vLLM has a long list of options. We tried seven, one at a time, and wrote down what each one bought and what it cost.

### How many requests should run at once?

There is [a cap on how many requests may run together](https://github.com/ycheng22/hands-on-vLLM/blob/main/docs/experiments/E2.1.md). Here are 32 users against different caps. "Slowest first tokens" is the wait that 95% of requests stayed under:

| Cap | Tokens per second | Slowest first tokens |
|---|---|---|
| 4 | 239 | 28.4 s |
| 8 | 375 | 16.6 s |
| 16 | 478 | 8.8 s |
| 32 | 546 | 1.6 s |
| 32, with a tiny KV cache | 461 | 10.3 s |

A low cap doesn't protect anyone. It only moves the wait into a queue at the door.

The last row is a trap we set on purpose. With too little cache, vLLM has to throw out a running request to make room and later compute it again from the start. That is **preemption**. It happened 135 times in a minute, and nothing looked broken: the server still made 461 tokens a second. But hardly any answer was on time.

### Can requests share work?

Every extraction request starts with the same long instructions. With **prefix caching**, vLLM keeps the blocks it has already computed and [reuses them for any prompt that starts the same way](https://github.com/ycheng22/hands-on-vLLM/blob/main/docs/experiments/E2.2.md):

![Two requests that start with the same rules. The first computes four rules blocks and two blocks of document A. The second reuses the four rules blocks and computes only two blocks of document B](/blogs-repo/images/hands_on_vllm/prefix-cache.svg)

When three out of four requests shared their opening text, the card served **almost twice as many** (1.20 to 2.27 per second). When nothing was shared, it cost nothing. It is on by default, and the lesson is about how you write prompts: put the part that never changes first.

### What happens when someone sends a very long prompt?

Everyone else would freeze while the GPU reads it. **Chunked prefill** [splits the long prompt over several steps](https://github.com/ycheng22/hands-on-vLLM/blob/main/docs/experiments/E2.3.md), so running answers keep moving:

![A 3,000-token prompt arrives while others are writing. With chunking off, one long step holds everyone up. With chunking on, the prompt is read in two parts, and the running answers get a token in each step](/blogs-repo/images/hands_on_vllm/chunked-prefill.svg)

In light traffic, the slowest first tokens improved from 2.8 to 1.9 seconds. Under heavy traffic it stopped helping, because the cache was full by then. Fair sharing can't create capacity.

### What is the GPU waiting for?

Often, for Python. Each decode step launches hundreds of tiny jobs, and launching them takes longer than running them. **CUDA graphs** [record the whole step once and replay it](https://github.com/ycheng22/hands-on-vLLM/blob/main/docs/experiments/E2.4.md) with a single command. The gap between tokens fell from 29.6 to 10.7 milliseconds. It costs 14 seconds at startup and room for about 3,000 tokens of cache.

### Can we make it write valid JSON?

Yes, [by not letting it write anything else](https://github.com/ycheng22/hands-on-vLLM/blob/main/docs/experiments/E2.5.md). With **structured outputs**, you give vLLM a schema, and at every step it blocks the tokens that would break it. Answers that fit our schema went from **74% to 100%**, with no slowdown we could measure.

The model already wrote valid JSON every time. It just didn't write *ours*. It gave a price of `0`, which our schema doesn't allow, or a date in the wrong format.

### Two ideas that didn't pay off here

**[Speculative decoding](https://github.com/ycheng22/hands-on-vLLM/blob/main/docs/experiments/E2.7.md)** guesses several tokens ahead and lets the model check them in one go. We used the simplest kind, which guesses by copying from the prompt. Only 7 to 9% of the guesses were right. The slowest extraction answers got faster with four users, but a single user got slower, and it took 19% of the cache.

**[Offline batch mode](https://github.com/ycheng22/hands-on-vLLM/blob/main/docs/experiments/E2.8.md)** hands vLLM the whole pile of documents at once, with no web server. It was only 4% faster than the server at full load. The same engine is running underneath.

Here is the full price list:

| Setting | What it bought | What it cost |
|---|---|---|
| Cap of 32, not 4 | 2.3x the tokens | Slower for each user |
| Prefix caching | 1.9x the requests, if 75% share | Nothing |
| Prompt chunks | A faster first token | Nothing |
| CUDA graphs | 3x the tokens for one user | 14 s at startup, some cache |
| JSON schema | 74% to 100% valid | Nothing we could see |
| Guess ahead | Faster in some cases | 19% of the cache |
| Offline batch | 4% more speed | 46 s to load |

**The defaults were already good.** The big wins came from matching the engine to our work: shared instructions and a strict schema.

**Next question:** every answer now has the right shape, but many still have the wrong content. A schema can't fix that. Can we fit a smarter model?

## Part 3: Can a smarter model fit?

Qwen3-4B is more than twice as big. Its weights need 7.5 GiB at the usual 16 bits per number, and our card has less than 7 GiB free.

The way in is **quantization**: store each weight in 4 bits instead of 16. We used [a method called GPTQ](https://github.com/ycheng22/hands-on-vLLM/blob/main/docs/experiments/Q1.md), which rounds the weights one layer at a time and uses sample prompts to make up for each rounding error as it goes:

<picture><source media="(max-width: 900px)" srcset="/blogs-repo/images/hands_on_vllm/gptq-phone.svg"><img src="/blogs-repo/images/hands_on_vllm/gptq.svg" alt="How the model was shrunk. 256 sample prompts, half travel documents and half chat, and the 16-bit Qwen3-4B held in PC memory go into GPTQ, which works one layer at a time on the same card. The result is 2.5 GiB of 4-bit weights, which vLLM's Marlin code unpacks to 16-bit as it computes"></picture>

The rounding took about 15 minutes, on the same gaming card.

To know what we lost, we also needed the original's score. So we ran it anyway, [keeping part of the model in ordinary PC memory](https://github.com/ycheng22/hands-on-vLLM/blob/main/docs/experiments/Q0.md). That was seven times slower, but it only had to be right. All three models read the same 150 test documents. The score (**F1**) runs from 0 to 1 and counts both missed and invented details:

| | 1.7B, 16-bit | 4B, 4-bit | 4B, 16-bit |
|---|---|---|---|
| Score | 0.678 | **0.844** | 0.855 |
| Perfect documents | 12% | 16% | 24% |
| Weights, GiB | 3.2 | **2.5** | 7.5 |
| Token gap, ms | 11 | 12 | n/a |
| Cache per token, KiB | 112 | 144 | 144 |
| Chats served on time | 8 | 4 | n/a |

**A bigger model at 4 bits beat a smaller one at 16, in less memory**, and kept 98.7% of the original's score. It is hardly slower either, because 4 bits per weight means fewer bytes to read for each token.

It isn't free. The bigger model keeps more notes per token, so half as many chats fit within the limits. And fewer documents came out perfect, 16% against 24%, so check the measure that matters to you. On two general tests of 100 questions each, the 4-bit model did worse on one and better on the other, both within the noise.

**Next question:** this is the model we want to run. How many requests can it take?

## Part 4: How much traffic can it really take?

### Is there one number?

We hoped so. We sent requests at random moments, as real users would, and [raised the rate until the limits broke](https://github.com/ycheng22/hands-on-vLLM/blob/main/docs/experiments/L1.md). Each dot is a two-minute run:

![Share of requests that met every limit in each run, against the arrival rate. At 0.42 requests per second all eight runs pass, though the one extraction run with unseen documents only reaches 96 percent. At 0.50 the runs spread from 67 to 95 percent, and the lowest is again the one with unseen documents. From 0.57 upward every run fails, falling to 6 percent at 2 requests per second](/blogs-repo/images/hands_on_vllm/capacity.svg)

At 0.42 requests a second, every run passed. That's 25 a minute, and it looks like an answer. Then we ran extraction for ten minutes at a *lower* rate, 0.36 a second. It failed, with 83% on time:

![Requests per minute in the ten-minute run. Minutes five and six bring 46 and 33 requests, of which 15 and 13 were too late. Minutes seven and nine have 2 and 6 late requests, and the other minutes have none](/blogs-repo/images/hands_on_vllm/burst.svg)

The average was fine. The burst in minutes five and six wasn't. With steady arrivals at almost the same rate, 0.35 a second, every request was on time. **Capacity isn't one number. It depends on how bursty the traffic is and how long you watch.**

What ran out during the burst? Not memory, since only about a fifth of the cache was in use, and nothing was waiting in line. The engine let everyone in, up to 19 requests at once, and each of them got a thinner slice of the same speed. Remember this for Part 5.

### Can a benchmark fool you?

Ours tried twice. First, the tool that sends the traffic sent up to 1.7 times more than we asked for, so every rate in this post is what actually arrived.

Second, look at the hollow dots. Those runs sent documents that the server had already seen, so the prefix cache had nearly the whole prompt ready. The solid green dots are documents it mostly had not seen: a narrow 96% at 0.42 a second, and only 67% at 0.50. **If you repeat a test with the same prompts, you are partly testing the cache.**

### Can other programs use it?

We put a small web service in front, with one address: send a document to `/extract`, get JSON back.

<picture><source media="(max-width: 900px)" srcset="/blogs-repo/images/hands_on_vllm/service-phone.svg"><img src="/blogs-repo/images/hands_on_vllm/service.svg" alt="The service. A client sends a document to a FastAPI app, which checks the JSON and retries once. The app calls vLLM, running the 4-bit Qwen3-4B with a JSON schema. Prometheus and Grafana collect speed, queue and memory from both. A release gate sends two minutes of traffic and 50 documents to vLLM and compares seven numbers with a baseline kept in git"></picture>

Here is a real exchange, shortened. First the document, then the answer:

```text
TRAVELLER    LINDQVIST, ROSA
HOTEL CITY   SEATTLE
AMOUNT PAID  2,662.90 GBP
```

```json
{
  "doc_type": "other",
  "traveler_names": [
    "lindqvist, rosa"
  ],
  "stay": { "city": "seattle" },
  "total_price": {
    "amount": 2662.9,
    "currency": "GBP"
  }
}
```

The JSON is valid, and two details are wrong. The type should be `hotel`, and the traveler should be `rosa lindqvist`. **A schema guarantees the shape of an answer, not the truth of it.** In a test with 20 documents, all 20 came back in the right shape on the first try.

### How do we keep it fast?

One careless change can undo all of this. So [a single command](https://github.com/ycheng22/hands-on-vLLM/blob/main/docs/experiments/G1.md) replays two minutes of traffic, scores 50 documents, and compares seven numbers with a saved baseline. We tested the gate by switching off CUDA graphs. The first two rows are the times that 95% of requests stayed under:

| Check | Before | Graphs off |
|---|---|---|
| First token | 0.34 s | 0.27 s, pass |
| Whole answer | 4.1 s | **12.3 s, fail** |
| On time | 100% | **72.5%, fail** |
| Score | 0.847 | 0.844, pass |

If we had checked only the first token and the score, this would have shipped.

**Next question:** that is the ceiling for one 8 GB card. What would more hardware buy?

## Part 5: Would a bigger GPU help?

### What does twice the memory buy?

Kaggle lends out a Tesla T4 for free. It is a data center GPU with 16 GB, twice what we have. [We moved the same model and the same traffic over](https://github.com/ycheng22/hands-on-vLLM/blob/main/docs/experiments/C1.md).

The KV cache grew two and a half times. Then extraction at 0.42 requests a second, which our gaming card had passed, **failed in all three runs**, with 92% on time.

The reason is the one from Part 1: every token means reading all the weights. How fast that goes depends on **memory bandwidth**, not on memory size. On paper the T4 reads 320 GB a second and our card 448. The typical gap between tokens was 32 milliseconds on the T4 and 21 on ours. We had bought more of something we weren't short of.

The T4 also has room for the 4B model at its full 16 bits. It fits, but it doesn't serve: with chats arriving at random, at best 43% were on time.

*The repo also shows the T4 doing better at chat. We leave that open here. In most of those runs the prompts were already in the T4's cache, and on the gaming card almost none were.*

### What do two GPUs buy?

**Tensor parallelism** [splits every layer across two GPUs](https://github.com/ycheng22/hands-on-vLLM/blob/main/docs/experiments/C3.md). Each one reads half the weights, and then they add up their results:

![Qwen3-4B at 16 bits. One T4 reads all 7.6 GiB for each token, which takes 41 milliseconds. Two T4s read 3.8 GiB each and add up the results, which takes 21 milliseconds](/blogs-repo/images/hands_on_vllm/two-gpus.svg)

Twice the bandwidth, half the gap. Now compare three ways to serve the same chats, at 0.50 requests a second:

| Setup | Slowest gaps | On time |
|---|---|---|
| One T4, 16-bit model | 85 ms | 43% |
| Two T4s, 16-bit model | 40 ms | 100% |
| One T4, 4-bit model | 44 ms | 100% |

Doubling the hardware and shrinking the model do the same job, because both cut what each GPU has to read. **Quantization isn't only a way to save memory. It's a way to go faster.**

## What the whole journey taught us

Each time we hit a limit, it was a different one:

| Where we were | What ran out | What helped |
|---|---|---|
| Naive server | It served one at a time | Batching |
| 16 chats on vLLM | Time to the first token | Fewer users at once |
| A cache made too small | Memory | A cap that fits the cache |
| The 1.7B model | Knowledge | A 4B model at 4 bits |
| A burst of requests | Speed per token | Steadier arrivals |
| A T4 with 16 GB | Bandwidth | Two GPUs, or 4 bits |

Five habits stayed with us:

1. **Count answers that arrive on time**, not tokens per second.
2. **Find out what you are short of** before you change a setting or buy a GPU.
3. **Give a capacity number with its conditions:** the rate, how bursty, and for how long.
4. **Doubt your own benchmark.** Check what it really sent, and what the server remembered.
5. **Guard speed and quality together.** A change can break one and leave the other looking perfect.

## The tools behind it

| Tool | What we use it for | First in |
|---|---|---|
| vLLM | Serving the model | Part 1 |
| Transformers | The naive server | Part 1 |
| GuideLLM | Sending the traffic | Part 1 |
| xgrammar | Enforcing the schema | Part 2 |
| LLM Compressor | Shrinking the model | Part 3 |
| lm-eval | General skill tests | Part 3 |
| FastAPI, Pydantic | The service | Part 4 |
| Prometheus, Grafana | Watching it run | Part 4 |

To go deeper, open [hands-on-vLLM on GitHub](https://github.com/ycheng22/hands-on-vLLM). Every experiment has a one-page note with its setup, results and surprises. The diagrams and charts here are redrawn from those notes and their saved results, so that they work on phones and in dark mode. If you want to see prompts and structured answers from the application's side, the [RAG-lab walkthrough](/blog/rag_01_inside_rag_lab) picks up there.

## Cheatsheet: every term in one place

Every term and technique from the lab, in the order you meet them. The number is the part where each one first matters.

### The basics

- **LLM (large language model):** a model that writes text by predicting what comes next. *(1)*
- **Inference and serving:** running a trained model, and doing it for many users at once. *(1)*
- **vLLM (V1 engine):** the open-source serving engine this lab is about. V1 is the current design of its core. *(1)*
- **Token:** the small piece of text a model reads and writes. *(1)*
- **Parameters (weights):** the numbers a model has learned. 1.7B means 1.7 billion of them. *(1)*
- **Precision (FP16):** how many bits each number takes. FP16 is 16 bits, or 2 bytes. `--dtype half` asks for it. *(1)*
- **BF16:** another 16-bit format. Our GPU generation doesn't support it in hardware, so we use FP16. *(1)*
- **Prompt and chat template:** your text, and the wrapper that marks who said what. *(1)*
- **System prompt:** the standing instructions that come before the user's text. *(2)*
- **Thinking mode:** Qwen3 can reason in writing before it answers. We switched it off everywhere. *(1)*
- **Temperature 0 (greedy decoding):** always pick the most likely token, so runs can be compared. *(1)*
- **OpenAI-compatible API:** vLLM accepts the same requests as OpenAI's API, so existing clients work. *(1)*
- **Streaming (server-sent events):** sending tokens to the user as they are written. *(1)*

### How an answer is made

- **Prefill:** the first phase, reading the whole prompt. *(1)*
- **Decode:** the second phase, writing one token at a time. *(1)*
- **Attention:** how the model looks back at earlier tokens. TRITON_ATTN is the attention code that vLLM picked for our card. *(1)*
- **Logits:** the score the model gives every possible next token. *(2)*
- **KV cache:** the model's saved notes (keys and values) on every token so far. *(1)*
- **KV cache per token:** 2 x layers x KV heads x head size x bytes. 112 KiB for our 1.7B model, 144 KiB for the 4B. *(1)*
- **KV block:** the unit vLLM stores notes in, 16 tokens in our version. *(1)*
- **PagedAttention:** storing the KV cache in blocks, so a request takes only what it uses. *(1)*
- **KV pool (KV capacity):** all the cache that is left after weights and working space, counted in tokens. *(1)*
- **Memory-bound:** limited by how fast weights can be read, not by how fast the GPU can calculate. *(1)*

### Measuring speed

- **TTFT (time to first token):** the wait before anything appears. *(1)*
- **ITL (inter-token latency):** the gap between tokens after that. *(1)*
- **E2E (end-to-end latency):** the time for the whole answer. *(1)*
- **Queue time:** how long a request waits before the engine starts on it. *(2)*
- **Percentiles (p50, p95, p99):** p95 is the time that 95% of requests stayed under. p50 is the middle one. *(1)*
- **Tail latency:** the slowest few requests, which an average hides. *(1)*
- **Throughput:** tokens or requests finished per second, late ones included. *(1)*
- **SLO (service level objective):** the time limits we promise to meet. *(1)*
- **Goodput:** requests per second that met every limit. *(1)*
- **SLO attainment:** the share of requests that met every limit. We need 95%. *(4)*
- **Concurrency (streams):** how many requests are in progress at once. *(1)*
- **Synchronous run:** one request at a time, the calmest test there is. *(1)*
- **GPU utilization:** the share of time the GPU is doing anything. It read about 92% with one user, so it says little about spare room. *(1)*

### The engine at work

- **Naive server:** `generate()` behind a web address, one request at a time. *(1)*
- **Batching:** serving several requests in one pass over the weights. *(1)*
- **Continuous batching:** requests join and leave the batch at every step. *(1)*
- **Scheduler:** the part of vLLM that decides what goes into the next step. *(2)*
- **Engine step:** one pass of the model that gives each running request its next token. *(1)*
- **Kernel:** a small program that runs on the GPU. *(2)*
- **Fused kernels:** several small GPU programs merged into one. *(1)*
- **`gpu-memory-utilization`:** the share of the card that vLLM may use. We ended up at 0.85. *(1)*
- **`max-model-len`:** the longest conversation allowed, prompt and answer together. *(1)*
- **Out of memory (OOM):** asking the GPU for more memory than it has. The program stops. *(1)*
- **Startup log:** where vLLM prints the size of the KV pool. The same setup gave us between 13,000 and 25,000 tokens, so read it every time. *(1)*
- **Peak activation memory:** the working space for one step, measured at startup. *(1)*
- **Cold and warm start:** a first launch that has to compile code, and a later one that reuses it. *(1)*
- **Warm-up:** a few throwaway requests before measuring. *(1)*

### Settings and features

- **`max-num-seqs`:** the cap on requests that run together. *(2)*
- **Preemption (recompute):** throwing out a running request to free cache, then computing it again later. *(2)*
- **Automatic prefix caching (APC):** reusing cached blocks for prompts that start the same way. *(2)*
- **Block hash:** a fingerprint of a block and everything before it, used to find a match. *(2)*
- **Cache hit rate:** the share of prompt tokens found in the cache. *(2)*
- **Chunked prefill:** reading a long prompt in pieces, so other requests keep moving. *(2)*
- **`max-num-batched-tokens`:** the token budget for one step. *(2)*
- **CUDA graphs:** a recorded GPU step that can be replayed with one command. *(2)*
- **Eager mode (`--enforce-eager`):** no recording and no compiling. Slower, but it leaves more cache. *(2)*
- **torch.compile:** PyTorch's tool for turning model code into faster code. *(2)*
- **Structured outputs (guided decoding):** blocking every token that would break a given format. *(2)*
- **JSON schema:** the description of the fields and types an answer must have. *(2)*
- **xgrammar:** the library that turns a schema into a list of allowed tokens at each step. *(2)*
- **Valid JSON and schema-valid:** it can be parsed, and it also has the right fields and formats. *(2)*
- **Speculative decoding:** guess a few tokens, then check them all in one step. *(2)*
- **N-gram speculation (prompt lookup):** guess by copying what followed the same words in the prompt. *(2)*
- **Draft model:** a small second model that does the guessing. N-gram speculation needs none. *(2)*
- **Acceptance rate:** the share of guesses that were right. *(2)*
- **Offline inference (`LLM` class):** giving vLLM a list of prompts in Python, with no server. *(2)*

### Shrinking the model

- **Quantization:** storing numbers with fewer bits. *(3)*
- **Weight-only quantization:** shrinking the weights and leaving the calculations at 16 bits. *(3)*
- **W4A16 (INT4):** weights in 4 bits, calculations in 16. *(3)*
- **GPTQ:** rounds weights layer by layer, and passes each error on to the weights that are still to be rounded. *(3)*
- **Calibration set:** sample prompts that show GPTQ which errors matter. Ours has 256. *(3)*
- **UltraChat:** the public chat data that half of our sample prompts come from. *(3)*
- **Group size:** how many weights share one scale, here 128. *(3)*
- **Dampening:** a small number that keeps GPTQ's math stable. *(3)*
- **`lm_head`:** the last layer, which picks the token. We left it at 16 bits. *(3)*
- **LLM Compressor:** the tool that ran GPTQ for us. *(3)*
- **Marlin:** the GPU code in vLLM that unpacks 4-bit weights as it calculates. *(3)*
- **CPU offload (`--cpu-offload-gb`):** keeping some weights in PC memory and copying them over at every step. Slow, but it fits. *(3)*
- **PCIe:** the connection between the GPU and the rest of the PC, and between our two T4s. *(3)*

### Measuring quality

- **Information extraction:** pulling set fields out of free text. *(2)*
- **Synthetic data:** made-up documents from a generator, so the right answers are known. *(2)*
- **Seed:** the starting number that makes random data come out the same every time. *(2)*
- **Distractors and negatives:** misleading amounts in a document, and documents that hold no booking at all. *(2)*
- **Data splits:** separate documents for calibration (256), development (50) and testing (150), with different layouts in each. *(3)*
- **Ground truth (gold labels):** the correct answers that we score against. *(2)*
- **Precision, recall and F1:** how many found details are right, how many right details were found, and one score for both. *(2)*
- **Micro-F1:** F1 over all fields of all documents together. *(2)*
- **Exact match:** the share of documents with no mistake at all. *(3)*
- **Reference and recovery:** the original model's score, and the share of it that the small version keeps. *(3)*
- **A1 and A2:** the lab's two quality tests, travel documents and general skills. *(3)*
- **lm-eval:** a standard tool for testing models, used for A2. *(3)*
- **GSM8K and IFEval:** school math problems, and a test of following instructions to the letter. *(3)*
- **Paired comparison (McNemar test):** comparing two models question by question, to see whether a gap is more than luck. *(3)*
- **Confidence interval:** the range the true value plausibly lies in. With 100 questions it is wide. *(3)*

### Traffic and capacity

- **GuideLLM:** the tool that sends traffic and times the answers. *(1)*
- **Workload (W1 to W5):** the kind of request being sent: chat, extraction, a shared opening, long prompts, and a mix of long and short. *(1)*
- **Fixed output length:** making every answer equally long, so that speeds compare fairly. *(1)*
- **Arrival rate:** how many requests come in each second. *(4)*
- **Constant and Poisson arrivals:** evenly spaced, and at random moments as real users come. *(4)*
- **Offered and measured rate:** what you asked the tool to send, and what it really sent. *(4)*
- **Burst:** many requests in a short time. *(4)*
- **Knee:** the rate after which on-time answers fall away. *(4)*
- **Capacity envelope:** what a setup can take at different rates, traffic patterns and durations. *(4)*
- **Repetition:** running the same test again. Use new prompts, or you measure the cache. *(4)*

### Running it as a service

- **FastAPI and Pydantic:** the web framework, and the library that checks the JSON. *(4)*
- **Endpoint:** one address of a service. Ours is `/extract`. *(4)*
- **Retry:** asking the model once more when an answer fails the check. *(4)*
- **Prometheus and Grafana:** one collects measurements, the other draws them. *(4)*
- **Counter, gauge and histogram:** a number that only grows, one that goes up and down, and a spread of values. *(4)*
- **Running and waiting requests:** two gauges to watch. A growing waiting line means trouble. *(4)*
- **Docker Compose:** starts the service and its dashboards together. *(4)*
- **Regression gate:** a check that blocks a change when speed or quality drops. *(4)*
- **Baseline:** the saved numbers that a new run is compared with. *(4)*
- **Negative test:** breaking something on purpose, to see whether the gate notices. *(4)*
- **Run ID and manifest:** a name for each run, and a record of its versions and settings. *(1)*

### More hardware

- **VRAM:** the GPU's own memory. *(1)*
- **Turing (compute capability 7.5):** NVIDIA's GPU generation from 2018. Both our card and the T4 belong to it. *(1)*
- **WSL2:** Linux running inside Windows, which is how our card ran vLLM. *(1)*
- **Memory bandwidth:** how many gigabytes the GPU can read each second. On paper, 448 for our card and 320 for a T4. *(5)*
- **Tensor parallelism (`--tensor-parallel-size`):** splitting every layer across GPUs. TP=2 means two GPUs. *(5)*
- **All-reduce:** the step in which GPUs add up their partial results. *(5)*
- **NCCL and NVLink:** NVIDIA's library for that step, and a fast cable for it. Our T4 pair had no NVLink. *(5)*
- **Kaggle:** a site that lends out GPUs for free, where we ran the T4 tests. *(5)*

### Planned, but not run yet

- **AWQ:** another way to round to 4 bits. We used a ready-made AWQ model only to check that the setup worked. *(3)*
- **W8A8 and SmoothQuant:** 8 bits for both weights and calculations, and a method that prepares a model for it. *(3)*
- **Multi-LoRA:** serving several small add-ons on top of one shared model. *(2)*
