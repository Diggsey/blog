+++
title = "How do you know it's zero?"
description = "Why calculators get simple sums wrong, and what it takes to make one that doesn't guess."
+++

*(Not here for the maths? You can just [try the calculator](https://diggsey.github.io/calculator/).)*

*(Disclaimer: I built the calculator with Claude)*

Computers are bad at maths. Even programs whose only job is to do basic calculations, such as Windows Calculator, will just throw their hands up and guess when things get a bit tricky.

![Python and JavaScript give 2,251,799,813,685,248 for 1/(√2 + √3 − √(5 + 2√6)), which has no answer. Windows Calculator says "Cannot divide by zero" for 1 ÷ (√(2.25 + 1e-60) − 1.5), which is about 3 × 10⁶⁰](images/hook.png)

These are wrong in opposite ways: the first missed a zero, and the second saw a zero that wasn't there.

They're not even predictable. You'd think that using more digits would help, but it just comes down to luck. Sometimes programs like these happen upon the correct answer, and when they don't, the extra digits can make it *more* wrong.

![The same sum with more digits: huge answers at 15, 19, 26 and 40 digits, and the right result, by luck, at 16, 20 and 30](images/hook-digits.png)

What if we actually want a calculator that gives the right answers? I had a pocket calculator in school that seemed miles ahead of Windows Calculator and ran on a tiny chip with a few KB of memory! Why is it so hard to do the same or even better on a modern PC?

## Windows Calculator, a complaint

Giving the wrong answers isn't even the worst feature of Windows Calculator. My personal bugbear is that it [wipes the input when you switch between modes](https://github.com/microsoft/calculator/issues/114)! It also [ignores the order of operations in "standard" mode](https://github.com/microsoft/calculator/issues/206), so you will get different results for `2 + 3 × 2` depending on what mode you're in. It [can't display results as fractions](https://github.com/microsoft/calculator/issues/204).

So what's even the point? I may as well just type my equation into Google.

![Windows Calculator showing 123,456,789 in Standard mode, then 0 after switching to Scientific mode](images/windows-mode-switch.png)

![Windows Calculator giving 10 for 2 + 3 × 2 in Standard mode and 8 in Scientific mode](images/windows-precedence.png)

When I see such a low bar, it's very tempting to try to hop over it, and [so I did](https://diggsey.github.io/calculator/). But first: why does so much software give these wrong answers?

## The zero that wasn't

For over six years, Windows Calculator [gave a tiny number instead of zero](https://github.com/microsoft/calculator/issues/222) for `√2.25 − 1.5`.

My first thought was that it was doing calculations using limited precision arithmetic, so [when numbers cannot be represented exactly, errors creep in](https://en.wikipedia.org/wiki/Floating-point_arithmetic#Accuracy_problems). That's exactly what trips up Python and JavaScript in the first example. However, this doesn't quite add up here. (Or subtract, for that matter.) Both 2.25 and 1.5 can be represented exactly, and Python and JavaScript actually get this one right! Furthermore, I discovered that it actually stores values as fractions with arbitrary denominators, so even values like 1/3 should be able to be stored exactly.

No: the real culprit is the way it computes square roots. It does this with logarithms, using the identity: `sqrt(2.25) == exp(log(2.25)/2)` and it's this logarithm whose result cannot be exactly represented as a fraction.

So, how did they [fix this bug](https://github.com/microsoft/calculator/pull/2424)?

That's right, they just round the result to zero if it's tiny compared to the numbers that went in! And that's why we get our false "divide by zero" error in the second example:

![Windows Calculator showing 0 for √2.25 − 1.5, and also 0 for √(2.25 + 1e-60) − 1.5](images/windows-near-miss.png)

One of these really is zero and the other isn't, but Windows Calculator can't tell them apart.

## How a pocket calculator gets away with it

It turns out that pocket calculators have exactly the same problem, but they're better at hiding it. A [Casio fx-115ES PLUS](https://www.casio.com/content/dam/casio/global/support/manuals/calculators/pdf/004-en/f/fx-115ESPLUS_991ESPLUSC_EN.pdf) calculates to 15 digits but only displays 10, so by the time the errors get big enough to see, you've probably finished your exam.

![1 ÷ 3 × 3 worked out to 15 digits gives 0.999999999999999, which is shown as 1 on a 10-digit display](images/hidden-digits.png)

(As an aside, the way they calculate sines and cosines on such a tiny chip is [really clever](https://en.wikipedia.org/wiki/CORDIC). The Sinclair Scientific [fitted the whole calculator into 320 instructions](https://static.righto.com/calculator/sinclair_scientific_simulator.html) in 1974, although they ran out of space for π so it's printed on the case.)

Newer Casios will also give you `2√2` if you type in `√8`, which looks like they must be doing something smarter. However, the manual has a whole list of limits on when this works, and warns that it might show an ordinary decimal as a multiple of π by mistake. The only way I can see that happening is if it calculates the decimal first and then goes looking for a multiple of π that matches, although that's just speculation on my part.

![11 to the 6th over 13, and 156158413π over 3600, agree for their first 13 digits and then differ](images/pi-coincidence.png)

`11^6/13` has nothing whatsoever to do with π, but you need 14 digits to find that out.

## More digits don't help

On a PC we can have as many digits as we want, so why not just use loads of them?

```
cos(π/7) − cos(2π/7) + cos(3π/7) − 1/2
```

![To 10 and 40 digits, the cosine sum and √(2.25 + 10⁻⁶⁰) − 1.5 are both all zeros. At 66 digits the second one shows some 3s](images/more-digits.png)

If any of the digits come out as non-zero then the number isn't zero, job done. If they're all zero then you haven't actually found anything out, because the next one might not be. The second number here looks identical to the first one for 60 digits.

## What would it take to do better?

So if I want to clear that very low bar, I can't just use more digits, and I can't round things off and hope. As far as I can tell, there are five problems to solve:

1. **Keep the exact number.** As soon as you turn something into a decimal, you've lost.
2. **Work out whether something is zero.** Actually work it out, without rounding.
3. **Find a nice way to write the answer.** Nobody wants to see half a page of cube roots if the answer is just π.
4. **Admit it when you don't know.** There are going to be things it can't solve, and it needs to say so.
5. **Don't guess what I meant either.** There's no point getting the maths right if it was the wrong question.

I'll go through them in order.

## 1. Keep the exact number

The obvious first step is to stop converting everything to decimals. `√2` stays as `√2`, π stays as π, and the decimal only gets calculated when it needs to be displayed.

![The answer to √8 + 1/2 cycling between 1/2 + 2√2, (1 + 4√2)/2 and 3.32842712474…](images/calc-forms.gif)

That's all one result, I'm just pressing Tab to cycle through the different ways to write it.

Storing numbers exactly doesn't tell you which ones are zero though. The cosine sum from earlier is stored exactly, and you'd still never guess that it was zero from looking at it.

## 2. Work out whether something is zero

### Why I care so much about zero

I realise I'm going on about zero a lot, and nobody is typing in sums that come to zero for fun. The problem is that the calculator has to answer this question over and over again to do pretty much anything else exactly.

![Four questions, "are these the same", "is this step allowed", "which side is it on" and "is this answer right", all lead to "is x zero?"](images/one-question.png)

To collect like terms or cancel a fraction, you need to know if two things are equal, and `a == b` is the same question as `a - b == 0`. That's literally the implementation:

```rust
let same = |x: &Canon, y: &Canon| is_zero(&x.sub(y));
```

Dividing is only OK if you're not dividing by zero, which is where Python fell over: it got `4.4e-16` for the bottom and happily divided by it. Square roots and logs need to know if they've been given something negative, and anything that rounds needs to know which side of an integer it's on. That's easy unless you're sitting exactly on the boundary. `∛(2+√5) + ∛(2−√5)` is exactly 1, but floating point makes it 0.9999999999999999, so if you round it down you get 0.

![The calculator rounding ∛(2+√5) + ∛(2−√5) down to 1, and reporting division by zero for 1/(√2 + √3 − √(5 + 2√6))](images/calc-floor.png)

The most useful one is checking answers. If you can test for zero then you can check *any* answer, by subtracting it from the question, and it doesn't matter where the answer came from. So you can come up with answers however you like, as long as you prove them afterwards.

Windows Calculator even does this already! After calculating a root, it rounds it to the nearest integer, and if raising that back to the original power gives exactly what you started with, it uses the integer instead. That's why `√4` was never broken. It only tries integers though, so `√2.25` was out of luck.

### Five ways to answer

Plenty of people have had to deal with this before, and they've mostly gone for one of these:

![Five ways to answer "is it zero?": hide it, keep looking, say probably, say don't know, and prove it](images/five-answers.png)

Pocket calculators hide it, and since December 2025 so does Windows.

Android's calculator puts Microsoft to shame. [Hans Boehm's design](https://doi.org/10.1145/3385412.3386037) stores each number as a fraction multiplied by a "recursive real", which is basically a function that will calculate as many digits as you ask it for. You can keep scrolling the result sideways and it will keep producing more of them, all correct. Simple roots and multiples of π are handled specially so that they're exact, but if it doesn't recognise your zero then you get to scroll through zeros until you're bored, and dividing by it [just times out](https://android.googlesource.com/platform/packages/apps/ExactCalculator/+/android-cts-7.1_r5/docs/arithmetic-overview.html).

Mathematica has a function called [`PossibleZeroQ`](https://reference.wolfram.com/language/ref/PossibleZeroQ.html), so at least it's upfront about it. [SymPy](https://docs.sympy.org/latest/guides/assumptions.html) gives you `True`, `False` or `None`, and it's your problem if you get `None`.

I wanted the last one. A calculator that's right 99% of the time is really annoying, because it looks exactly the same when you're in the other 1%. So mine isn't allowed to guess: if it says that something is zero, that's because it has proved it.

![The calculator, showing that the cube root of 7 + 5√2 is exactly 1 + √2](images/calculator.png)

### Digits can prove it after all

I lied a bit about digits. For a lot of numbers, you can work out in advance how close to zero they could possibly get without being zero. It's called a separation bound, and it comes from computational geometry, where [getting a sign wrong](https://people.mpi-inf.mpg.de/~mehlhorn/ftp/leda_real_TGA.pdf) puts a point on the wrong side of a line and everything after that is nonsense.

To see why it works, take `a + b√2` where `a` and `b` are integers, and multiply it by its conjugate:

```
(a + b√2) × (a − b√2) = a² − 2b²
```

The right-hand side is an integer, and `√2` is irrational, so it's only zero if `a` and `b` are both zero. Otherwise it's at least 1 (ignoring the sign), so if the conjugate isn't too big, then the number you started with can't be too small. For `a` and `b` up to 10, the conjugate is at most 10 + 10√2, or about 24, so the original number is either zero or at least 1/24:

![All values of a + b√2 near zero, for a and b up to 10. None but zero itself falls within 0.041 of zero, and the nearest is 7 − 5√2 at 0.071](images/gap.png)

You only need enough digits to tell that you're inside the gap.

The same thing works for anything made out of fractions and roots, and that includes sines and cosines of nice angles, although you end up with more conjugates. For the cosine sum, double it first to get rid of the 1/2:

```
2cos(π/7) − 2cos(2π/7) + 2cos(3π/7) − 1
```

This has two conjugates, and you get an integer if you multiply all three together. None of them can be bigger than 2 + 2 + 2 + 1 = 7, so if ours isn't zero then it's at least 1/(7 × 7) = 1/49, which makes the original sum at least 1/98.

![A band from −1/98 to 1/98 in which the cosine sum can only be zero. Working it out to two decimal places puts it well inside](images/hook-band.png)

1/98 is just over 0.01, so you can prove that this thing is *exactly* zero by calculating it to **two decimal places**, which I still find slightly ridiculous.

![The calculator showing 0 for cos(π/7) − cos(2π/7) + cos(3π/7) − 1/2](images/calc-hook.png)

(My calculator uses a more pessimistic bound than this, so it does calculate more than two.)

## 3. Find a nice way to write the answer

All of this only helps if you already have an answer to check, and it's not always obvious what that would be:

![A sum of two cube roots, full of π³ − 3π, which the calculator simplifies to π](images/calc-cardano.png)

That's π. Once you know that, you can subtract π and prove that you get zero, but something has to come up with π in the first place.

### By hand

Sometimes you can assume what the answer is going to look like, and solve for it. Let's say `√(5 + 2√6)` is really two square roots added together:

```
√(5 + 2√6) = √a + √b
5 + 2√6 = a + b + 2√(ab)
a + b = 5,  ab = 6
√(5 + 2√6) = √2 + √3
```

Cube roots are more of a pain. For `∛(7 + 5√2)` you can add on the conjugate, and then because the two of them multiply to −1, you get a cubic equation for the sum:

```
s = ∛(7 + 5√2) + ∛(7 − 5√2)
∛(7 + 5√2) × ∛(7 − 5√2) = ∛(49 − 50) = −1
s³ + 3s − 14 = 0,  so s = 2
```

Two numbers that add to 2 and multiply to −1 have to be `1 + √2` and `1 − √2`, and ours is positive so it's the first one.

![The calculator simplifying ∛(7 + 5√2) to 1 + √2](images/calc-denest.png)

### In general

Most of what you'd actually type in doesn't need anything that fancy, it needs a long list of boring steps, and the difficulty is in picking the right ones. The normal way to do this is to have a bunch of rewrite rules and keep applying them, but every time you apply one, you lose whatever you had before. That's a problem for something like `(π + 1)² − 1`, where you have to multiply out the brackets before you can factor it into `π·(2 + π)`:

![The cost of (π + 1)² − 1 rises from 8 to 12 when multiplied out, then falls to 7 and finally 5 at π·(2 + π)](images/climb.png)

If your rules only ever make things simpler then you're stuck at the start, and if they always multiply out then they'll wreck anything that was already factored.

### Keeping every version

An e-graph gets around this by never replacing anything. When a rule says that two expressions are equal, you put them both in the same group (an "e-class"). Expressions are built out of e-classes rather than out of other expressions, so once `3²` and `9` are in the same e-class, everything that contains one of them gets the other version for free. They've been around since 1980, when [Greg Nelson](https://en.wikipedia.org/wiki/E-graph) came up with them for theorem provers.

All that sharing makes a huge difference. If you count every order and every way to place the brackets, there are 17.6 billion ways to write the sum of ten different things, and they all fit into an e-graph with 57,012 entries.

![Written ways to add up n things grow to 17.6 billion at ten things, while the e-graph holding them all grows to 57,012 entries](images/growth.png)

So you can run all of your rules until nothing changes, and only pick the best version right at the end. This is called [equality saturation](https://arxiv.org/abs/2304.04332), and it means you can stop worrying about what order the rules run in. I used [egglog](https://github.com/egraphs-good/egglog), and this is what it does with `2 × ln(3) + ln(π)`:

![Four stages of an e-graph. 2 × ln(3) gains the form ln(3²), then 3² gains the form 9, then the whole sum gains the form ln(9 × π)](images/egraph.png)

(This is from actually running it, but I left out the reordered copies. I also skipped step 1, since all it does is make those copies and work out that 2, 3 and π are positive.)

The orange bit is `ln(9 × π)`. It took three different rules to get there and none of them know about each other: one for `2 × ln(3) = ln(3²)`, one for `3² = 9`, and one for adding logs.

![The calculator showing ln(9π) for 2ln(3) + ln(π)](images/calc-ln.png)

### Rules that aren't always true

The other reason I went with egglog is that a lot of the rules you learned at school aren't quite true:

```
−1  =  √−1 · √−1  =  √(−1 · −1)  =  √1  =  1
```

`√a · √b = √(ab)` doesn't work if `a` and `b` are both negative. If you let that through, then 1 and −1 end up in the same e-class, and from there it will happily tell you that everything is equal to everything else. Herbie (which rewrites floating-point code to be more accurate) had some rules like this, and had to [throw away the wrong answers](https://arxiv.org/abs/2304.04332) at the end.

egglog is part e-graph and part Datalog, so you can store facts alongside the expressions, and make your rules depend on them. This is the real rule from my calculator, minus the bit that says which ruleset it's in:

```lisp
(rewrite (Mul (PowQ a q) (PowQ b q)) (PowQ (Mul a b) q)
         :when ((Pos a) (Pos b)))
```

`PowQ` is a fractional power, and `Pos` means positive, which is the only fact I ended up needing. The first few come from interval arithmetic: calculate upper and lower bounds for a number, and if the lower one is above zero then it's positive. The rest come from rules, like a positive times a positive being positive.

It's also why `√((1 − π)²)` comes out as `π − 1`, and not `1 − π`, which is negative:

![The calculator simplifying √((1 − π)²) to π − 1](images/calc-abs.png)

### What does "simplest" mean?

At the end of this you've got an e-class with every version that the rules could find, and you have to pick one. egglog lets you give everything a cost, so I picked some numbers: 1 for each digit or symbol, 3 for a function, and an extra 25 for a root inside another root because they're horrible to read.

![ln(9π) costs 6, ln(9) + ln(π) costs 9 and 2 × ln(3) + ln(π) costs 11](images/prices.png)

I can mess around with these as much as I like, and the worst that will happen is an ugly answer. I like `2 1/3` better than `7/3`, but `0.75` better than `3/4`, and if you think that's inconsistent then you can press Tab until you get the one you want.

### Where it runs out

E-graphs do still blow up eventually, and there's [a whole paper](https://arxiv.org/abs/2610.01198) on how reordering makes it happen. Ten things took 57,012 entries, and that roughly triples for each extra one. So the search gives up after a fixed amount of work. It's not based on time, because then you could get a different answer depending on how busy your computer was.

Rewriting also isn't going to turn `∛(7 + 5√2)` into `1 + √2`. The calculator solves the equation separately, and then adds the result to the same e-class.

### Why you need both

You can't just use the e-graph for everything. If the e-graph doesn't find that two things are equal, that doesn't mean they're different, it might have just given up. The separation bound will give you a definite answer, but only once you have something to ask it about.

![A loop: the suggesting half sends forms to check to the proving half, which sends back facts to build on](images/solver.png)

## 4. Admit it when you don't know

The separation bound only works for algebraic numbers, so as soon as you involve `e`, or a log, or π by itself, there's no known bound to use. I've got a collection of other tricks for those, and they cover a lot more than I expected, but they don't cover everything.

It might not even be possible. [Richardson proved in 1968](https://en.wikipedia.org/wiki/Richardson%27s_theorem) that there's no general method if your expression has a variable in it. For plain numbers I couldn't find a definite answer either way, so if you know of one, please tell me!

When it runs out of tricks, it says so:

![The calculator saying "can't determine whether part of this is exactly zero" for a large expression with 11th roots](images/calc-cant.png)

This is the same idea as the π example from earlier, but with 11th roots. The bottom really is zero, and I only know that because it was built that way. The calculator can't prove it, so it won't claim it. I'm fine with that: it means there's a rule missing that I can go and add, whereas if it had guessed correctly I'd have had no idea.

## 5. Don't guess what I meant

I haven't mentioned it yet, but my calculator also understands units. You can type in `60 mph * 30 min to km` and it will work out the distance, and it won't let you do things that make no sense, like adding metres to seconds. It's really useful, but it also gives it a lot more ways to misunderstand you.

Take `1/2m`. That could be half a metre, or it could be 1/(2 m), and I've no idea which one you meant. I decided that spaces should matter, and if there aren't any then it tells you to add some:

![1/2 m read as half a metre and 1 / 2m read as one over two metres, while 1/2m gets an error explaining both](images/typing.png)

Casio's version of this is that a multiplication without the × happens first, so `1÷2π` and `1÷2×π` give you different answers. That is responsible for a truly depressing number of internet arguments about `6÷2(1+2)`.

There are modes too, but all they change is which buttons you get. Whatever you typed is still there afterwards. How hard was that, Microsoft?

![The number 123456789 still in the input after switching from Advanced to Simple mode](images/modes.png)

### Temperatures and turns

Temperatures are a great way to break a calculator. If 20 °C + 20 °C is 40 °C, then the same sum in Fahrenheit should agree, but 68 °F + 68 °F is 136 °F, which is about 58 °C. Adding temperatures just doesn't mean anything, so mine won't do it. Subtracting them is fine, and gives you a difference.

![25 °C − 20 °C gives 5 Δ°C, 20 °C + 20 °C gives an error, 50 Hz is 50 rad/s and 50 turn/s is 100π rad/s](images/units.png)

The one on the right is going to annoy some people. 50 Hz normally gets converted to 100π rad/s, and mine says 50 rad/s. The 2π comes from there being 2π radians in a full turn, but there's nothing about "50 Hz" that says anything is turning. It could be a dripping tap. (You should probably get that looked at.) If you do mean turns, then say `50 turn/s` and you'll get your 2π:

![50 Hz is 50 per second, 50 turn/s is 100π rad/s, and one turn is 2π radians](images/turn.png)

If you're into this sort of thing, then have a look at [Frink](https://frinklang.org/), [Numbat](https://numbat.dev/docs/) and [Qalculate!](https://qalculate.github.io/), which were all doing units properly long before I was.

## So, how do you know?

Here's Windows Calculator next to mine:

![Windows Calculator shows 0 for both sums. This one shows 0 for the first and 3.33…×10⁻⁶¹ for the second](images/ending.png)

They both get the first one right, but Windows Calculator only got there by rounding, and you can tell because it does exactly the same thing to the second one.

Computers are still bad at maths, but I'd like to think this one is a bit less bad. Have a go at breaking it, and if you get a wrong answer, or it says "can't determine" for something that you can prove, then please [open an issue](https://github.com/Diggsey/calculator/issues)!

**Try it:** <https://diggsey.github.io/calculator/> · **Source:** <https://github.com/Diggsey/calculator>

### Further reading

- Hans Boehm, [Towards an API for the Real Numbers](https://doi.org/10.1145/3385412.3386037), on the thinking behind Android's calculator, and a [friendlier summary](https://blog.acolyer.org/2020/10/02/toward-an-api-for-the-real-numbers/).
- [A calculator app? Anyone could make that](https://chadnauseam.com/coding/random/calculator-app) and [The Impossible Calculator](https://asteriskmag.com/issues/10/the-impossible-calculator), two more tellings of the Android story.
- Zhang and others, [Better Together: Unifying Datalog and Equality Saturation](https://arxiv.org/abs/2304.04332), the egglog paper.
- [Associativity and Commutativity in Equality Saturation](https://arxiv.org/abs/2610.01198), on why reordering is hard.
