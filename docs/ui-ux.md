# LangRush — P10 UI/UX Polish

Improve visual quality + usability **without changing core mechanic or architecture.** **No replacement of game architecture; no new feature; no mechanic change.** `game-core`,`PATHS`,`RaceScene`,`PrototypeScene`,`GameCanvas`,`MatchService`,`App` structure unchanged. 

## Visual direction
**2D stylized/pixel.** `PrototypeScene` block token + generated textures + lane markers; `RaceScene` generated token/flag; clean spacing; `rounded-2xl`,`shadow`,`border`; dark mode; `max-w`,`grid`,`flex-wrap`. Lightweight `tween` movement; stun flash/tint; feedback. `Tailwind`. 

## Player must immediately understand
- **Route difficulty**: Easy/Medium/Hard + color + keyboard (E/M/H). 
- **Potential reward**: `+1`/`+2`/`+4`. 
- **Potential penalty**: `stun 1s/2s/3.5s`, hard `−1`. `PATHS`. 
- **Current position**: step `x/24`, checkpoint `n/6`, progress bar, `MAX_STEPS`. `game-core`. 
- **Opponent positions**: `RaceScreen opponents` (P06 `MatchPlayer`), connected/stunned/rank. **Not sacrificing clarity.** 

## Tasks
1. Reviewed screens. 
2. **Navigation**: Home→Solo/Prototype/Lobby/Profile/Review; Exit; Back; `screen`. `HomeScreen`. 
3. **Lobby UI**: code, players+host+ready+online, busy, error, min/max, host, leave. `LobbyScreen`. 
4. **Game HUD**: `RaceScreen`,`PrototypeScreen`,`PrototypeScene`. 
5. **Route selection**: `CheckpointModal` + `PrototypeScreen`. 
6. **Question interface**: `QuestionModal`. 
7. **Correct/wrong feedback**: `QuestionModal`,`feedback`,`isCorrect`,`role=status`,`aria-live`,`PrototypeScene`. 
8. **Player status**: `stunned`,`stunRemaining`,`connected`,`ready`,`isHost`,`status`. 
9. **Results**: `ResultsScreen` reachable (`setScreen('results')` when `raceFinished`, P00), accuracy, vocab, replay/home. 
10. **Responsive**: `max-w`,`grid`,`flex`,`sm`. 
11. **Loading + error states**: `AuthScreen.loading`,`LobbyScreen.busy/error`,`ProfileScreen`,`ReviewScreen`,`@alert`. 
12. **Accessibility**: `role=dialog`,`aria-modal`,`aria-labelledby`,`aria-label`,`aria-checked`,`aria-live`,`kbd`, keyboard, `focus`, `aria-progressbar`,`aria-valuenow`, dark. 

## `CheckpointModal`
Uses **`game-core.PATHS`** (no local 4th copy; no mechanic change). `ORDER`. reward + penalty. `aria`. 

## `ResultsScreen`
**Unreachable P00 fixed.** `App` `useEffect` `raceFinished`→`results`. `handlePlayAgain`. 

## `RaceScreen`
HUD + progress + `opponents`. `stunned`. `MAX_STEPS`. `GameCanvas`. 

## No sacrifice
gameplay clarity over effects. 

**Stop after visual verification.**
