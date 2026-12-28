---
title: '[Encryption 01] Encryption basics, and what AI and quantum change'
description: 'A beginner-friendly tour of AES, RSA, elliptic curves, SHA-256 and digital signatures, then what AI and quantum computers really threaten and which algorithms to choose.'
date: '2026-12-28'
tags: ['Security', 'Encryption', 'Post-Quantum', 'AI']
background: '/blogs-repo/images/encryption.png'
showBackground: true
pinned: true
numberOfLike: 0
author: 'Cheng'
---

Every time you open a website, unlock your phone or push code to GitHub, several cryptographic algorithms run before you notice. You don't need the math to use them well. You need to know **what each one is for, which ones are out of date, and what is about to change**.

This guide is for people new to IT. Parts I and II cover the algorithms you will meet most often. Parts III and IV look at AI and quantum computers. Part V turns it all into a short list of choices.

The facts were checked on December 28, 2026. This area is moving quickly, so follow the links before you make a decision that depends on a date.

**Contents:**

- [Part I: The four jobs](#part-i-the-four-jobs)
- [Part II: The algorithms you will meet](#part-ii-the-algorithms-you-will-meet)
  - [1. Symmetric encryption: AES and ChaCha20](#1-symmetric-encryption-aes-and-chacha20)
  - [2. Public-key encryption: RSA](#2-public-key-encryption-rsa)
  - [3. Key exchange: Diffie-Hellman and elliptic curves](#3-key-exchange-diffie-hellman-and-elliptic-curves)
  - [4. Hashing: SHA-256](#4-hashing-sha-256)
  - [5. Password hashing: Argon2id](#5-password-hashing-argon2id)
  - [6. Digital signatures](#6-digital-signatures)
  - [7. All together: what happens in HTTPS](#7-all-together-what-happens-in-https)
- [Part III: What AI changes](#part-iii-what-ai-changes)
- [Part IV: What quantum computers change](#part-iv-what-quantum-computers-change)
- [Part V: What to choose](#part-v-what-to-choose)
- [Glossary](#glossary)

## Part I: The four jobs

Beginners often call all of this "encryption". It is really four different jobs, and most confusion disappears once you ask which job you need.

![Four jobs of cryptography. Encryption keeps data secret, with AES and ChaCha20. Key exchange agrees on a key in public, with X25519 and ML-KEM. Hashing notices any change, with SHA-256 and SHA-3. Signatures prove who sent something, with RSA, ECDSA and ML-DSA](/blogs-repo/images/encryption_basics/01-four-jobs.svg)

- **Encryption** answers "Can anyone else read this?" The right key reverses it.
- **Key exchange** answers "How do we agree on a key?" It creates the key that encryption then uses.
- **Hashing** answers "Has this changed?" It uses no key and can't be reversed.
- **Signatures** answer "Who sent this, and is it intact?" Anyone can check one, but only the key's owner can make one.

**Key takeaway:** Hashing is not encryption. If someone says a password was "encrypted with SHA-256", they mean hashed, and there is no key that turns it back.

## Part II: The algorithms you will meet

### 1. Symmetric encryption: AES and ChaCha20

*Job: encryption*

Symmetric encryption uses **one shared key** to lock and unlock. It is fast, so it does nearly all the heavy lifting: disk encryption, database encryption, VPNs and the contents of every HTTPS page.

![Symmetric encryption. The message Meet at 6 pm is encrypted with AES into unreadable bytes, then decrypted with AES back to the original. The same key is used on both sides](/blogs-repo/images/encryption_basics/02-symmetric.svg)

- **AES** is the standard almost everyone uses. It comes with 128, 192 or 256-bit keys, and most modern processors have built-in instructions for it.
- **ChaCha20** does the same job and runs well on devices without those instructions.

A cipher also needs a **mode**, which says how to handle data longer than one block. This is where beginners get hurt:

- Use an **authenticated** mode such as **AES-GCM** or **ChaCha20-Poly1305**. It hides the data and also detects tampering.
- Avoid **AES-ECB**. It encrypts identical blocks to identical output, so patterns in the data stay visible.
- Never use the same key and nonce (a number used once) twice in GCM. Repeating one can expose the data.

Older ciphers you may still find are **DES**, **3DES** and **RC4**. Replace them. NIST has [not allowed 3DES for encrypting new data since the end of 2023](https://www.nist.gov/news-events/news/2023/06/nist-withdraw-special-publication-800-67-revision-2).

Here is authenticated encryption in Python, using the `cryptography` package:

```python
import os
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

key = AESGCM.generate_key(bit_length=256)
nonce = os.urandom(12)  # new for every message

sealed = AESGCM(key).encrypt(nonce, b"Meet at 6 pm", None)
print(AESGCM(key).decrypt(nonce, sealed, None))  # b'Meet at 6 pm'
```

If anyone changes a single byte of `sealed`, `decrypt` raises an error instead of returning bad data.

Symmetric encryption leaves one problem open: how do two people who have never met get the same key?

[Standards: AES (FIPS 197)](https://csrc.nist.gov/pubs/fips/197/final) · [ChaCha20-Poly1305 (RFC 8439)](https://www.rfc-editor.org/info/rfc8439/)

### 2. Public-key encryption: RSA

*Job: encryption of small secrets, and signatures*

Public-key (or asymmetric) cryptography uses **a pair of keys**. What one locks, only the other opens. You can publish the first and keep the second to yourself.

![Bob makes a pair of keys. The public key is shared with everyone and Alice uses it to lock a message. The private key never leaves Bob and is the only one that unlocks it](/blogs-repo/images/encryption_basics/03-public-key.svg)

**RSA** is the classic example. Multiplying two huge prime numbers is easy. Working backward from the result to the two primes is extremely hard, and RSA's safety rests on that gap.

RSA is slow, so nobody encrypts a video with it. It protects small things, such as a symmetric key, or signs a hash.

Key size matters. In September 2026 a researcher [factored an 896-bit RSA number](https://saweis.net/posts/rsa-896.html) and warned that 1024-bit keys are within reach of large GPU fleets. The same post says 2048-bit RSA is not affected. Treat **2048 bits as the minimum** and prefer **3072** for anything new.

### 3. Key exchange: Diffie-Hellman and elliptic curves

*Job: key exchange*

Key exchange solves the problem from section 1. Two people each keep one secret, swap one public value, and both arrive at the same key. Someone watching the whole conversation still can't compute it.

![Alice keeps secret a and Bob keeps secret b. They exchange public values A and B in the open. Alice combines a with B, Bob combines b with A, and both get the same shared key. An eavesdropper sees only A and B](/blogs-repo/images/encryption_basics/04-key-exchange.svg)

The original version is **Diffie-Hellman**. The modern version runs on **elliptic curves**, which reach similar strength with much smaller keys: a 256-bit curve is roughly comparable to 3072-bit RSA against today's known public attacks.

Names you will see:

- **X25519:** key exchange on the curve called Curve25519.
- **P-256 and P-384:** NIST curves, used for key exchange and signatures.
- **ECDH and ECDHE:** Diffie-Hellman on an elliptic curve.
- **ECDSA and Ed25519:** signatures on elliptic curves.

The final **E** in ECDHE means *ephemeral*: a fresh key for every session. If a server's long-term key leaks next year, last year's recorded sessions stay closed. That property is called **forward secrecy**.

### 4. Hashing: SHA-256

*Job: detecting change*

A hash function turns any input into a short, fixed-length fingerprint. The same input always gives the same fingerprint, and any change gives a completely different one.

![Pay Alice $100 and Pay Alice $900 are both hashed with SHA-256. The two fingerprints look unrelated. One digit changed and 121 of 256 bits flipped](/blogs-repo/images/encryption_basics/05-hash.svg)

You can try it yourself:

```python
import hashlib

print(hashlib.sha256(b"Pay Alice $100").hexdigest()[:16])  # ab95d3cd12811726
print(hashlib.sha256(b"Pay Alice $900").hexdigest()[:16])  # f21dc59551a45f12
```

Hashes check downloads, identify Git commits and form part of every digital signature.

- **Use:** SHA-256 (part of the SHA-2 family) or SHA-3.
- **Replace:** MD5 and SHA-1. Researchers can create two different files with the same fingerprint. NIST wants [SHA-1 gone by the end of 2030](https://www.nist.gov/news-events/news/2022/12/nist-retires-sha-1-cryptographic-algorithm).

### 5. Password hashing: Argon2id

*Job: storing passwords*

Passwords are a special case. SHA-256 is designed to be fast, and fast is exactly wrong here: an attacker who steals your user table can try enormous numbers of guesses per second.

A password hash is **slow on purpose**, and it adds a random **salt** so that two people with the same password get different results. The [OWASP guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) recommends, in order:

1. **Argon2id**
2. **scrypt**, if Argon2id isn't available
3. **bcrypt**, for older systems
4. **PBKDF2**, when FIPS rules require it

Don't write this yourself. Use the version built into your framework.

### 6. Digital signatures

*Job: proving who sent something*

A signature runs the key pair in the other direction. You sign with your **private** key, and anyone can check the result with your **public** key.

![Alice hashes a document and signs the hash with a private key. Anyone can check the signature with Alice's public key and the document. The result is either valid, meaning from Alice and unchanged, or not valid, meaning changed or forged](/blogs-repo/images/encryption_basics/06-signature.svg)

Signatures protect software updates, website certificates, signed Git commits and login tokens. Common algorithms are **RSA**, **ECDSA** and **Ed25519**.

One thing to remember is that a signature hides nothing. A signed document is still readable by everyone.

### 7. All together: what happens in HTTPS

When your browser shows a padlock, it has just used all four jobs in a fraction of a second.

![HTTPS connection between browser and website in four steps. 1: key exchange, both send key shares. 2: signature, the site proves its identity. 3: hash, checking nothing was altered on the way. 4: encryption, AES or ChaCha20 for all the data](/blogs-repo/images/encryption_basics/07-https.svg)

*Simplified from TLS 1.3, the current version of the protocol behind HTTPS.*

This pattern is everywhere: **public-key algorithms start the conversation, symmetric algorithms carry it**. Keep it in mind, because quantum computers threaten the first half far more than the second.

[Standard: TLS 1.3 (RFC 8446)](https://www.rfc-editor.org/info/rfc8446/)

## Part III: What AI changes

"AI broke encryption" makes a good headline. The real picture has three layers, and they are at very different stages.

![Three layers where AI matters. People and passwords: cloned voices and convincing phishing steal keys without breaking anything, happening now. Code that uses the algorithms: AI finds old bugs in libraries fast, for attackers and defenders, happening now. The algorithms themselves: one candidate badly weakened, other findings not yet explained, early and moving](/blogs-repo/images/encryption_basics/08-ai-layers.svg)

### People: the easiest way around encryption

Nobody needs to break AES if you hand over the password. The FBI counted [about $893 million in reported losses to AI-related scams in 2025](https://www.malwarebytes.com/blog/scams/2026/06/americans-lost-nearly-900-million-to-ai-powered-scams-fbi-says), including cloned voices and deepfake video.

**What helps:** passkeys or hardware security keys, and a second channel to confirm any request for money or access.

### Code: AI is very good at finding bugs

An algorithm can be perfect while the software around it is not. In January 2026, OpenSSL, one of the most widely used encryption libraries, fixed 12 vulnerabilities, and [an AI system had found all of them](https://aisle.com/blog/aisle-discovered-12-out-of-12-openssl-vulnerabilities). Most were low severity and one was high. [Three dated back to 1998-2000](https://www.schneier.com/blog/archives/2026/02/ai-found-twelve-new-vulnerabilities-in-openssl.html).

This helps defenders and attackers alike. It shortens the time you have to install a patch.

AI can also write the bugs. In [one small study](https://arxiv.org/abs/2604.27001), researchers asked three AI models for encryption code in Rust. Only 23% of the samples compiled, and 57% of those had a security flaw.

**What helps:** update libraries quickly, use well-known libraries instead of custom code, and have someone review any encryption code an AI writes.

### Math: early results, and one open question

Three things from 2026 are worth separating:

1. **A proposed algorithm was weakened.** An AI model [found an attack on HAWK](https://www.anthropic.com/research/discovering-cryptographic-weaknesses), a candidate signature scheme. For its smallest version, the work needed fell from 2^64 to 2^38 steps. HAWK was never deployed, but this shows that AI can find new attacks.
2. **A shortened AES was attacked faster.** The same work sped up an attack on 7 of the 10 rounds of AES-128. Full AES is not broken.
3. **Something undisclosed was found.** On December 5, Anthropic and OpenAI [said](https://www.anthropic.com/news/joint-statement-cryptography) that their models had found weaknesses in the math of some cryptography that protects the internet. They are holding back the details. They say it is not an immediate public threat and does not affect NIST's post-quantum standards.

The third item is the open question. **The companies have not said which algorithm is affected.** Some outside experts [suspect 256-bit elliptic curves](https://words.filippo.io/nsa-advisory/), P-256 in particular. That is informed guessing, not a confirmed break.

Browser makers are acting without waiting for the details. [Chrome](https://blog.google/security/keeping-https-connections-safe-in-chrome/) and [Firefox](https://groups.google.com/a/mozilla.org/g/dev-security-policy/c/Hz2eddjL68c) will stop trusting certificate authorities that use P-256 keys on **March 15, 2027**. If you run a website, check your certificate chain before then.

**Key takeaway:** AI has not publicly broken AES, SHA-256 or RSA-2048. It has made slow patching and slow migration riskier.

## Part IV: What quantum computers change

A quantum computer is not a faster laptop. It is a different kind of machine that is dramatically better at a few specific problems. Two quantum algorithms matter here, and they have very different effects.

![A large quantum computer, not built yet, affects two families. Shor's algorithm solves the math behind RSA, Diffie-Hellman and elliptic curves, so they are broken and must be replaced. Grover's algorithm speeds up guessing against AES, ChaCha20, SHA-2 and SHA-3, which are still standing, and 256-bit versions have room to spare](/blogs-repo/images/encryption_basics/09-quantum-effect.svg)

- **Shor's algorithm** solves the exact math problems behind RSA, Diffie-Hellman and elliptic curves. Longer keys are not a practical way out. These algorithms need replacing.
- **Grover's algorithm** speeds up brute-force guessing. In theory it halves the effective strength of a key, so a 256-bit key would behave like a 128-bit one, which is still far out of reach. In practice the gain is smaller, and NIST says even [AES-128 will remain secure for decades](https://csrc.nist.gov/projects/post-quantum-cryptography/faqs).

### How close is it?

No public machine can break RSA-2048 today. What keeps changing is the estimate of how big such a machine must be.

![Bar chart of estimated physical qubits needed. RSA-2048: 20 million in a 2019 estimate, under 1 million in a 2025 estimate, under 100,000 in a 2026 preprint. 256-bit elliptic curves: under 500,000 in a 2026 estimate](/blogs-repo/images/encryption_basics/11-qubit-estimates.svg)

*Sources: [RSA-2048 in 2019 and 2025](https://arxiv.org/abs/2505.15917), [RSA-2048 in 2026](https://thequantuminsider.com/2026/02/13/new-architecture-could-cut-quantum-hardware-needed-to-break-rsa-2048-by-tenfold-study-finds/), [256-bit curves in 2026](https://arxiv.org/abs/2603.28846). Each paper assumes different hardware, so read this as a trend, not a ranking.*

Today's machines have hundreds to a few thousand noisy qubits. Nobody can give you a reliable date for the rest.

### Why it matters before the machine exists

![Harvest now, decrypt later. Today traffic is recorded while still encrypted. For years the copy sits in storage. Later a quantum computer recovers the key. Then old secrets become readable](/blogs-repo/images/encryption_basics/10-harvest-now.svg)

An attacker can record your encrypted traffic now and open it later. This is called **harvest now, decrypt later**. It is why **key exchange is being upgraded first**. Signatures can wait a little longer, because a forged signature is only useful once the machine exists.

### The replacements

Post-quantum cryptography runs on ordinary computers. It uses math problems that neither normal nor quantum computers are known to solve efficiently. NIST has published three standards so far:

- **[ML-KEM](https://csrc.nist.gov/pubs/fips/203/final)** for key exchange. This is the default, and NIST recommends the ML-KEM-768 size.
- **[ML-DSA](https://csrc.nist.gov/pubs/fips/204/final)** for signatures. This is the general-purpose choice.
- **[SLH-DSA](https://csrc.nist.gov/pubs/fips/205/final)** for signatures. It is bigger and slower but relies only on hash functions, which makes it a good backup.

You may also see their earlier names: Kyber, Dilithium and SPHINCS+.

Two more, HQC and Falcon, [are still being standardized](https://csrc.nist.gov/Projects/post-quantum-cryptography).

The price is size. An X25519 public key is 32 bytes, while an ML-KEM-768 public key is 1,184. An ECDSA P-256 signature is 64 bytes, while an ML-DSA-65 signature is 3,309.

These algorithms are young, so the common approach is a **hybrid**: run the old and the new key exchange together, and the connection stays safe if either one holds. In TLS the recommended hybrid is [X25519MLKEM768](https://www.rfc-editor.org/info/rfc10024/).

You are probably using it already. Cloudflare says [73% of human connections](https://blog.cloudflare.com/project-quantum-leap/) to its network were post-quantum encrypted in December 2026, and [OpenSSH](https://www.openssh.org/pq.html) has used a post-quantum key exchange by default since 2022.

AI and quantum meet here too. In November 2026, AI-assisted research described a new quantum attack on structured lattices, the kind of math behind ML-KEM and ML-DSA. A [review group of cryptographers](https://cirg.org/statements/1/) found it needs far more computation than attacks already known, so it does not break the standards. Their advice was to keep migrating, choose the highest security level your application supports, and use hybrids.

### The timeline

- **After 2030:** NIST plans to deprecate RSA and elliptic-curve algorithms.
- **After 2035:** NIST plans to disallow them.

Those dates come from [NIST IR 8547](https://csrc.nist.gov/pubs/ir/8547/final), finalized in October 2026. On December 3, NIST said [a more aggressive timeline is coming](https://www.nist.gov/pqc/nist-statement-implications-recent-research-cryptographic-security) but gave no new dates. Plan for sooner.

## Part V: What to choose

![What to move to for each job. Key exchange: from X25519, ECDH and RSA key transport to X25519MLKEM768, a hybrid that is ready now. Signatures: from RSA, ECDSA and Ed25519 to ML-DSA as support arrives. Encryption: from 3DES, RC4 and AES-ECB to AES-256-GCM or ChaCha20-Poly1305. Hashing: from MD5 and SHA-1 to SHA-256 or SHA-3. Passwords: from plain or fast hashes to Argon2id](/blogs-repo/images/encryption_basics/12-what-to-use.svg)

The same list in words, with what to avoid:

- **Encrypt data:** AES-256-GCM or ChaCha20-Poly1305. Avoid DES, 3DES, RC4 and ECB mode.
- **Exchange keys:** X25519MLKEM768. Avoid older methods on their own for data that must stay secret for years.
- **Sign:** RSA-3072 or P-384 today, and ML-DSA where your tools support it. Avoid RSA-1024, SHA-1 signatures and new long-lived P-256 keys.
- **Hash:** SHA-256, SHA-384 or SHA-3. Avoid MD5 and SHA-1.
- **Store passwords:** Argon2id. Avoid plain text, MD5 and SHA-256 on its own.

If you are just starting out, five habits cover most of the ground:

1. **Never invent your own encryption.** Use TLS 1.3 and a well-known library.
2. **Keep software updated.** Browsers, OpenSSL and OpenSSH deliver most of the post-quantum work for you.
3. **Protect the keys.** Use a secrets manager, never a Git repository.
4. **Write down where you use cryptography:** certificates, SSH keys, tokens, backups, devices. You can't replace what you can't find.
5. **Make algorithms easy to swap.** Put the choice in configuration, not scattered through code. This is called **crypto-agility**, and 2026 showed why it matters.

**Key takeaway:** Symmetric encryption and hashing are in good shape. The public-key algorithms that start every secure connection are the part being replaced, and the replacement has begun.

## Glossary

- **Cipher:** an algorithm that encrypts and decrypts.
- **Nonce:** a number that must be used only once with the same key.
- **Salt:** random data added to a password before hashing.
- **Certificate:** a public key plus an identity, signed by a trusted authority.
- **Certificate authority (CA):** an organization that browsers trust to sign certificates.
- **Forward secrecy:** old sessions stay secret even if a long-term key leaks later.
- **Qubit:** the basic unit of a quantum computer. Useful machines need many physical qubits to make one reliable one.
- **Post-quantum:** runs on normal computers and is designed to resist quantum attacks.
- **Hybrid:** a classical and a post-quantum algorithm used together.
