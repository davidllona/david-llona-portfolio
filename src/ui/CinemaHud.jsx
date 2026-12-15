import { useEffect, useState } from "react";
import { CINE, FILMS } from "../content/cine";
import { events } from "../experience/state";
import { cinema, endQuiz, nextRound, pick, quizReady, startQuiz, step } from "../worlds/cosmic/cinema";

const KEYS = { ArrowLeft: () => step(-1), ArrowRight: () => step(1) };

export function CinemaHud({ touch }) {
 const [view, setView] = useState(null);
 useEffect(() => {
  const onCinema = (event) => {
   const { car, quiz } = event.detail;
   setView(car === null ? null : { quiz: quiz && { ...quiz } });
  };
  events.addEventListener("cine", onCinema);
  return () => events.removeEventListener("cine", onCinema);
 }, []);
 useEffect(() => {
  if (!view) return;
  const onKey = (event) => {
   const quiz = cinema.quiz;
   if (event.code === "KeyE") cinema.leave?.();
   else if (!quiz && KEYS[event.key]) KEYS[event.key]();
   else if (quiz && !quiz.done && quiz.picked === null && ["1", "2", "3"].includes(event.key)) pick(Number(event.key) - 1);
   else if (quiz && quiz.picked !== null && event.key === "Enter") quiz.done ? endQuiz() : nextRound();
   else return;
   event.preventDefault();
  };
  window.addEventListener("keydown", onKey);
  return () => window.removeEventListener("keydown", onKey);
 }, [view]);

 if (!view) return null;
 const quiz = view.quiz;
 const round = quiz && !quiz.done ? quiz.rounds[quiz.round] : null;
 return (
  <div className="cinema" role="group" aria-label="Autocine">
   {round ? (
    <div className="cinema__options">
     {round.options.map((title, i) => (
      <button key={title} type="button" className="cinema__option" data-state={quiz.picked === null ? "" : title === round.answer ? "right" : quiz.picked === i ? "wrong" : "off"} disabled={quiz.picked !== null} onClick={() => pick(i)}>
       <kbd>{i + 1}</kbd> {title}
      </button>
     ))}
     {quiz.picked !== null && (
      <button type="button" className="cinema__button" onClick={nextRound}>
       Siguiente
      </button>
     )}
    </div>
   ) : (
    <div className="cinema__bar">
     {!quiz && FILMS.length > 1 && (
      <button type="button" className="cinema__button" aria-label="Película anterior" onClick={() => step(-1)}>
       ‹
      </button>
     )}
     {!quiz && FILMS.length > 1 && (
      <button type="button" className="cinema__button" aria-label="Película siguiente" onClick={() => step(1)}>
       ›
      </button>
     )}
     {!quiz && quizReady() && (
      <button type="button" className="cinema__button" onClick={startQuiz}>
       {CINE.quiz}
      </button>
     )}
     {quiz?.done && (
      <button type="button" className="cinema__button" onClick={endQuiz}>
       {CINE.board}
      </button>
     )}
     <button type="button" className="cinema__button cinema__button--leave" onClick={() => cinema.leave?.()}>
      {CINE.leave}
      {!touch && <kbd>E</kbd>}
     </button>
    </div>
   )}
  </div>
 );
}
