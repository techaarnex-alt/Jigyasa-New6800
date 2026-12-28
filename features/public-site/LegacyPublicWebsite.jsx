import detailStyles from "../../styles/public-details.css?inline";
import React, { useState, useEffect, useRef, useCallback } from "react";
import { useSite } from "../../context/SiteContext.jsx";
import "../../components/navigation/Navigation.css";
import "../../components/hero/Hero.css";
import "../../components/sections/Sections.css";
import "../../components/contact/Contact.css";

function scrollToId(e, id){
  e?.preventDefault();
  const targetId = id.replace('#','');
  const el = document.getElementById(targetId);
  if(window.location.hash !== `#${targetId}`){
    window.history.pushState(null, "", `#${targetId}`);
  }
  if(el && el.scrollIntoView){
    el.scrollIntoView({behavior:'smooth', block:'start'});
  }
}

function scrollToCurrentHash(){
  const targetId = window.location.hash.replace('#','');
  if(!targetId) return;
  const el = document.getElementById(targetId);
  if(el && el.scrollIntoView) el.scrollIntoView({behavior:'smooth', block:'start'});
}

window.addEventListener('hashchange', scrollToCurrentHash);
window.addEventListener('popstate', scrollToCurrentHash);
requestAnimationFrame(scrollToCurrentHash);

const SUBPAGES = {
  "follow-up": {kicker:"ENQUIRY & FOLLOW-UP", title:"We follow up on every enquiry — on record",
    intro:"Once you enquire about a plot, your query goes into a tracked follow-up queue, not a notebook that gets lost.",
    cards:[["Logged the same day","Every walk-in, call, or website enquiry is logged against a plot and a coordinator on the same day."],
      ["A fixed follow-up owner","One coordinator owns your enquiry end-to-end, so you're not repeating your story each time."],
      ["Scheduled site visits","Follow-ups include a proposed site visit slot, not just a check-in call."],
      ["Status you can ask for","Call or email us anytime and we can tell you exactly where your enquiry stands."]]},
  "crm": {kicker:"CUSTOMER RELATIONSHIP MANAGEMENT", title:"One record, from first call to possession",
    intro:"Your booking, payments, cheque clearance, registry and possession status all live under one buyer record internally.",
    cards:[["Single buyer file","Booking, payment history and documents are tied to your name and plot number."],
      ["No repeated paperwork","Because your details are on file, follow-up documentation doesn't start from zero."],
      ["Partner mapping","If you were referred by a partner or promoter, that's recorded too."],
      ["Access to your status","Ask your coordinator or call our office for a summary of your file anytime."]]},
  "calls": {kicker:"CALL TRACKING", title:"A dedicated desk for buyer & enquiry calls",
    intro:"Calls related to bookings, payments, and site queries are logged and routed to the right person.",
    cards:[["Direct line","+91 93360 81002 — reach our office directly."],
      ["Logged calls","Every inbound call about an existing booking is noted against that buyer's file."],
      ["Escalation path","Unresolved queries are escalated to a senior coordinator."],
      ["Office hours","Monday–Saturday. Outside these hours, leave your number via the contact form."]]},
  "buyers": {kicker:"FOR OUR BUYERS", title:"What to expect as a Jigyasa Group Of Companies buyer",
    intro:"A short, honest look at what the buying process involves, from the first site visit to holding your registry papers.",
    cards:[["Before you book","Visit the site, verify plot boundaries on ground, and get the layout plan explained."],
      ["Documents you'll need","ID proof, address proof and PAN are typically required; your coordinator confirms the exact list."],
      ["Payment options","Lump sum or EMI plans; PLC and any interest are disclosed at booking, not after."],
      ["After possession","You receive registry documents and a possession handover, on file for your reference."]]},
  "registration": {kicker:"PLOT REGISTRATION", title:"How plot registration works",
    intro:"Registration is initiated once your payment plan for a plot is complete, and is tracked plot-by-plot.",
    note:"Exact registration timelines and charges vary by site and are confirmed at booking — this is a general overview.",
    cards:[["Trigger point","Registration is taken up once your agreed payment schedule for the plot is complete."],
      ["Stamp duty & charges","Applicable charges are disclosed before the registry date, not added as a surprise."],
      ["Your presence","You (or an authorised representative with a power of attorney) attend the registry office."],
      ["What you get","Registered sale deed copies and an update to your buyer file marking registry complete."]]},
  "project-status": {kicker:"PROJECT & SITE STATUS", title:"Where each site currently stands",
    intro:"Here's the kind of status update we track per site internally, and can share with you on request.",
    cards:[["Layout & approval stage","Whether the site's layout plan is approved and by which authority."],
      ["Infrastructure status","Roads, drainage, boundary wall and lighting — completed vs. planned."],
      ["Booking status","How many plots are booked, reserved, or still available in a given block."],
      ["Possession readiness","Whether a block is possession-ready or pending infrastructure completion."]]},
  "admin": {kicker:"ADMINISTRATION", title:"Administration & internal oversight",
    intro:"This area covers internal administrative controls for our team.",
    internal:true,
    note:"This is an internal, staff-only area used for day-to-day site and account administration. If you're a customer or partner, please use Contact Us below and our team will help directly.",
    cards:[["Internal access only","Site creation, plot record management and internal approvals are handled here by authorised staff."],
      ["Not a customer portal","There's no customer login here — buyer and partner status is shared directly by your coordinator."]]},
  "report": {kicker:"REPORTS & TRANSPARENCY", title:"The kind of reporting we keep on every site",
    intro:"Internally, we track detailed reports on sales, payments, registry and possession for every site.",
    cards:[["Sales & business reports","Project-wise sales summaries and business totals, tracked per site."],
      ["Registry & possession reports","Which plots have registry done, which are pending, and possession-due lists."],
      ["Payment & pendency reports","Cheque clearance status, due instalments, and partner-wise pendency."],
      ["Ask for your extract","You can request a summary relevant to your own plot anytime."]]},
  "promoter": {kicker:"PROMOTER NETWORK", title:"Our promoter & partner network",
    intro:"Promoters and partners represent specific sites on our behalf, and are mapped in our system.",
    cards:[["Site-mapped promoters","Each promoter is assigned to specific sites, not our whole portfolio."],
      ["Verifiable identity","If someone claims to represent us, call our office to confirm before proceeding."],
      ["Payout tracking","Promoter commissions are tracked against actual closed bookings."],
      ["Want to become one?","See Partner With Us on our homepage, or contact us directly."]]},
  "daybook": {kicker:"DAILY TRANSACTION LOG", title:"Payments are logged the day they're received",
    intro:"Every payment — cash, cheque, or online — is entered into our daybook the day it comes in.",
    cards:[["Same-day entry","Payments are recorded the day they're received, not batched later."],
      ["Cheque status tracking","Cheques are tracked through clearance; a bounced cheque is flagged immediately."],
      ["Plot-linked, not generic","Every entry is tied to a specific plot and buyer account."]]},
  "investor": {kicker:"FOR INVESTORS", title:"Investing in land through Jigyasa Group Of Companies",
    intro:"For those looking at land as a longer-term investment, here's what our process offers.",
    note:"This is general information, not financial advice. Please make your own assessment or consult an advisor before investing.",
    cards:[["Documented ownership","Your plot is registered in your name, with a file tracking payment and registry history."],
      ["Site selection support","We can walk you through layouts, road access and development stage before you decide."],
      ["Transparent charges","PLC, interest (if any) and registry costs are disclosed upfront."],
      ["Long-term relationship","Ask us about our partner/investor terms for holding multiple plots over time."]]},
  "registry": {kicker:"REGISTRY PROCESS", title:"Getting your registry done, step by step",
    intro:"Registry is the legal transfer of the plot into your name — tracked as its own stage in your file.",
    cards:[["When it happens","Once your payment plan is complete, your file moves into the registry queue."],
      ["Documents needed","Valid ID, address proof and PAN; your coordinator confirms specifics."],
      ["At the registry office","You, or your authorised representative, attend on the scheduled date."],
      ["After registry","You receive certified copies of your registered sale deed."]]},
  "possession": {kicker:"POSSESSION PROCESS", title:"What happens at possession",
    intro:"Possession is physically handing your plot over to you, with documentation — the final step after registry.",
    cards:[["Possession-ready blocks","A block is marked possession-ready once its infrastructure is complete."],
      ["Joint site walk","We walk the plot boundaries with you, matching them against the approved layout map."],
      ["Handover documentation","You receive a possession letter alongside your registry papers."],
      ["Building on your plot","Once possession is complete, you're free to begin construction as per local norms."]]},
  "hr": {kicker:"CAREERS", title:"Work with Jigyasa Group Of Companies",
    intro:"We're a growing team across sales, site operations, and back-office roles in Lucknow.",
    cards:[["Sales & CRM roles","For people who enjoy meeting buyers and following through on commitments."],
      ["Site operations","On-ground coordination — site visits, boundary verification, vendor coordination."],
      ["Back office & accounts","Payment tracking, daybook maintenance, documentation support."],
      ["How to apply","Send your resume via Contact Us below and mention the role you're interested in."]]},
  "attendance": {kicker:"STAFF ATTENDANCE", title:"Staff attendance & scheduling",
    intro:"This area tracks day-to-day attendance for our internal team.",
    internal:true,
    note:"This is an internal, staff-only module for tracking employee attendance. It isn't something customers or partners need to access.",
    cards:[["Internal use only","Monthly and yearly attendance records for staff are maintained here by HR."],
      ["Not customer-facing","There's nothing here relevant to buyers, investors, or partners."]]},
  "logout": {kicker:"ACCOUNT", title:"You're not logged in",
    intro:"This is our public website — there's no login required to browse it, book a site visit, or get in touch.",
    internal:true,
    note:"If you were expecting a staff or partner login area, that lives on a separate internal system, not on this public site.",
    cards:[["Browsing is open to everyone","Projects, pricing, process and contact details are all public on this site."],
      ["Staff & partner logins","Handled through a separate internal system, not through this website."]]},
};

function buildSubpageHtml(slug){
  const d = SUBPAGES[slug];
  if(!d) return null;
  const noteHtml = d.note ? `<div class="${d.internal?'internal-note':'section-note'}">${d.note}</div>` : "";
  const cardsHtml = d.cards.map(([t,p]) => `<div class="card"><h3>${t}</h3><p>${p}</p></div>`).join("");
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${d.title} — Jigyasa Group Of Companies</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Manrope:wght@500;600;700;800&display=swap" rel="stylesheet">
<style>${detailStyles}</style></head>
<body>
<header class="top"><div class="wrap toprow">
  <div class="brand">Jigyasa Group Of Companies</div>
  <a class="back" href="#" onclick="window.close();return false;">&larr; Close tab</a>
</div></header>
<section class="hero"><div class="wrap">
  <div class="kicker">${d.kicker}</div><h1>${d.title}</h1><p>${d.intro}</p>
</div></section>
<main class="wrap">
  ${noteHtml}
  <div class="grid">${cardsHtml}</div>
  <div class="cta"><p>Have a question about this? Our team can walk you through it directly.</p>
    <a class="btnx" href="tel:+919336081002">Call +91 93360 81002</a>
  </div>
</main>
<footer class="wrap">© 2026 Jigyasa Group Of Companies — 19A/19, Near Shiva Greens Apartments, Vrindavan Yojna, Baraulikhalilabad, Lucknow, Uttar Pradesh 226029.</footer>
</body></html>`;
}

// Public information pages (internal-only SUBPAGES entries are not linked from the site).
const INFO_LINKS=[["buyers","For Buyers"],["registration","Plot Registration"],["registry","Registry Process"],["possession","Possession"],["project-status","Site Status"],["follow-up","Enquiry Follow-up"],["daybook","Payments Record"],["investor","For Investors"],["promoter","Promoter Network"],["hr","Careers"]];

function openSubpage(slug){
  const html = buildSubpageHtml(slug);
  if(!html) return;
  try{
    const blob = new Blob([html], {type: "text/html"});
    const url = URL.createObjectURL(blob);
    const win = window.open(url, "_blank");
    if(!win){
      alert("Your browser blocked the new tab. Please allow pop-ups for this site and try again.");
    }
  }catch(err){
    alert("Could not open this page in a new tab in this preview. It will work once you open the downloaded HTML file directly in your browser.");
  }
}

const IconMail = () => (<svg className="jit-i" viewBox="0 0 24 24" strokeWidth="1.6"><path d="M3 6h18v12H3z"/><path d="M3 7l9 6 9-6"/></svg>);
const IconPhone = () => (<svg className="jit-i" viewBox="0 0 24 24" strokeWidth="1.6"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>);
const IconPin = () => (<svg className="jit-i" viewBox="0 0 24 24" strokeWidth="1.6"><path d="M12 22s7-7.2 7-12a7 7 0 1 0-14 0c0 4.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.4"/></svg>);
const IconShield = () => (<svg className="jit-i" viewBox="0 0 24 24" strokeWidth="1.6"><path d="M12 3l7 3v6c0 5-3 8-7 9-4-1-7-4-7-9V6z"/><path d="M9 12l2 2 4-4"/></svg>);
const IconDoc = () => (<svg className="jit-i" viewBox="0 0 24 24" strokeWidth="1.6"><path d="M6 2h9l3 3v17H6z"/><path d="M14 2v4h4"/><path d="M9 12h6M9 16h6M9 9h3"/></svg>);
const IconCoins = () => (<svg className="jit-i" viewBox="0 0 24 24" strokeWidth="1.6"><ellipse cx="9" cy="7" rx="6" ry="3"/><path d="M3 7v6c0 1.7 2.7 3 6 3s6-1.3 6-3V7"/><path d="M3 13v4c0 1.7 2.7 3 6 3s6-1.3 6-3v-4"/><ellipse cx="17" cy="12" rx="4.5" ry="2.2"/></svg>);
const IconUsers = () => (<svg className="jit-i" viewBox="0 0 24 24" strokeWidth="1.6"><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M15.5 14a5 5 0 0 1 5 5"/></svg>);
const IconHeadset = () => (<svg className="jit-i" viewBox="0 0 24 24" strokeWidth="1.6"><path d="M4 13a8 8 0 0 1 16 0"/><rect x="3" y="13" width="4" height="6" rx="1"/><rect x="17" y="13" width="4" height="6" rx="1"/><path d="M20 19v1a3 3 0 0 1-3 3h-3"/></svg>);
const IconMenu = () => (<svg className="jit-i" viewBox="0 0 24 24" strokeWidth="1.6"><path d="M4 7h16M4 12h16M4 17h16"/></svg>);
const IconClose = () => (<svg className="jit-i" viewBox="0 0 24 24" strokeWidth="1.6"><path d="M6 6l12 12M18 6L6 18"/></svg>);
const IconTree = () => (<svg viewBox="0 0 24 24" strokeWidth="1.6" fill="none" width="26" height="26"><path d="M12 3l4.5 6h-2.7l3.7 5.2h-3l3 4.3H8l3-4.3h-3l3.7-5.2H8.5z"/><path d="M12 18.5V21"/></svg>);
const IconRoad = () => (<svg viewBox="0 0 24 24" strokeWidth="1.6" fill="none" width="26" height="26"><path d="M8 21L10 3h4l2 18"/><path d="M12 5v3M12 11v3M12 17v2"/></svg>);
const IconWall = () => (<svg viewBox="0 0 24 24" strokeWidth="1.6" fill="none" width="26" height="26"><rect x="3" y="10" width="7" height="5"/><rect x="10" y="10" width="7" height="5"/><rect x="6.5" y="5" width="7" height="5"/><path d="M17 15v-9l4 2v9"/></svg>);
const IconDrop = () => (<svg viewBox="0 0 24 24" strokeWidth="1.6" fill="none" width="26" height="26"><path d="M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z"/></svg>);
const IconLamp = () => (<svg viewBox="0 0 24 24" strokeWidth="1.6" fill="none" width="26" height="26"><path d="M12 3v3"/><path d="M8 6h8l-1.5 5h-5z"/><path d="M12 11v10"/><path d="M8 21h8"/></svg>);
const IconGate = () => (<svg viewBox="0 0 24 24" strokeWidth="1.6" fill="none" width="26" height="26"><path d="M4 20V6l8-3 8 3v14"/><path d="M4 20h16"/><path d="M9 20v-6h6v6"/></svg>);
const IconQuote = () => (<svg viewBox="0 0 32 24" width="34" height="26" fill="none"><path d="M9 2C4.6 4.4 2 8.2 2 12.6 2 16.5 4.6 19 8 19c2.8 0 5-2.1 5-4.9 0-2.6-1.9-4.5-4.4-4.5-.4 0-.8.1-1.1.2C8 7 10.2 4.6 13 3.1L9 2z" fill="#10532A"/><path d="M24 2c-4.4 2.4-7 6.2-7 10.6 0 3.9 2.6 6.4 6 6.4 2.8 0 5-2.1 5-4.9 0-2.6-1.9-4.5-4.4-4.5-.4 0-.8.1-1.1.2-.5-2.8 1.7-5.2 4.5-6.7L24 2z" fill="#10532A"/></svg>);

function WaveDivider({to}){
  return (
    <svg className="jit-wave" viewBox="0 0 1200 84" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0,30 C260,96 620,80 1200,4 L1200,22 C700,92 300,100 0,48 Z" fill="#10532A"/>
      <path d="M0,54 C300,104 700,94 1200,28 L1200,42 C720,102 320,108 0,66 Z" fill="#E8AE2C"/>
      <path d="M0,66 C320,108 720,102 1200,42 L1200,84 L0,84 Z" fill={to}/>
    </svg>
  );
}

/* ---------- Motion helpers (public website only) ---------- */
function prefersReducedMotion(){
  return typeof window!=="undefined" && !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
function unsplash(id,w){ return `https://images.unsplash.com/photo-${id}?w=${w}&q=72&auto=format&fit=crop`; }
function unsplashSet(id){ return [640,960,1400,2000].map(w=>`${unsplash(id,w)} ${w}w`).join(", "); }

// Adds .is-in to [data-reveal] elements as they scroll into view.
function useScrollReveal(){
  useEffect(()=>{
    const els=Array.from(document.querySelectorAll(".jit-root [data-reveal]"));
    if(prefersReducedMotion() || !("IntersectionObserver" in window)){ els.forEach(el=>el.classList.add("is-in")); return; }
    const io=new IntersectionObserver((entries)=>{
      entries.forEach(en=>{ if(en.isIntersecting){ en.target.classList.add("is-in"); io.unobserve(en.target); } });
    },{rootMargin:"0px 0px -8% 0px",threshold:0.12});
    els.forEach(el=>io.observe(el));
    return ()=>io.disconnect();
  },[]);
}

// Gentle vertical drift for images marked [data-parallax]; only while on screen.
function useParallax(){
  useEffect(()=>{
    if(prefersReducedMotion()) return;
    const els=Array.from(document.querySelectorAll(".jit-root [data-parallax]"));
    let raf=0;
    const update=()=>{
      raf=0;
      const vh=window.innerHeight;
      els.forEach(el=>{
        const box=(el.parentElement||el).getBoundingClientRect();
        if(box.bottom<-100 || box.top>vh+100) return;
        const p=(box.top+box.height/2-vh/2)/vh;
        const amt=Number(el.dataset.parallax)||36;
        el.style.transform=`translate3d(0,${(-p*amt).toFixed(1)}px,0) scale(1.14)`;
      });
    };
    const onScroll=()=>{ if(!raf) raf=requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll",onScroll,{passive:true});
    window.addEventListener("resize",onScroll);
    return ()=>{ window.removeEventListener("scroll",onScroll); window.removeEventListener("resize",onScroll); if(raf) cancelAnimationFrame(raf); };
  },[]);
}

// Counts up to an existing figure once it is visible.
function CountUp({to,suffix=""}){
  const ref=useRef(null);
  const [val,setVal]=useState(()=>prefersReducedMotion()?to:0);
  useEffect(()=>{
    if(prefersReducedMotion() || !("IntersectionObserver" in window)){ setVal(to); return; }
    let raf=0;
    const io=new IntersectionObserver(([en])=>{
      if(!en.isIntersecting) return;
      io.disconnect();
      const start=performance.now(), dur=1500;
      const tick=(t)=>{ const k=Math.min(1,(t-start)/dur); setVal(Math.round(to*(1-Math.pow(1-k,3)))); if(k<1) raf=requestAnimationFrame(tick); };
      raf=requestAnimationFrame(tick);
    },{threshold:0.4});
    if(ref.current) io.observe(ref.current);
    return ()=>{ io.disconnect(); if(raf) cancelAnimationFrame(raf); };
  },[to]);
  return <span ref={ref}>{val}{suffix}</span>;
}

// Swipe left/right on touch screens.
function useSwipe(onPrev,onNext){
  const start=useRef(null);
  return {
    onTouchStart:(e)=>{ const t=e.touches[0]; start.current={x:t.clientX,y:t.clientY}; },
    onTouchEnd:(e)=>{
      if(!start.current) return;
      const t=e.changedTouches[0], dx=t.clientX-start.current.x, dy=t.clientY-start.current.y;
      start.current=null;
      if(Math.abs(dx)>50 && Math.abs(dx)>Math.abs(dy)*1.3){ dx<0?onNext():onPrev(); }
    }
  };
}

const IconChevron = ({dir="right"}) => (<svg className="jit-i" viewBox="0 0 24 24" strokeWidth="1.8" style={{transform:dir==="left"?"scaleX(-1)":"none"}}><path d="M9 5l7 7-7 7"/></svg>);
const IconExpand = () => (<svg className="jit-i" viewBox="0 0 24 24" strokeWidth="1.7"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>);
const IconPause = () => (<svg className="jit-i" viewBox="0 0 24 24" strokeWidth="1.8"><path d="M9 5v14M15 5v14"/></svg>);
const IconPlay = () => (<svg className="jit-i" viewBox="0 0 24 24" strokeWidth="1.8"><path d="M8 5l11 7-11 7z"/></svg>);

/* ---------- Full-screen image viewer ---------- */
function Lightbox({images,index,onClose,onIndex}){
  const n=images.length;
  const go=useCallback((d)=>onIndex((index+d+n)%n),[index,n,onIndex]);
  const swipe=useSwipe(()=>go(-1),()=>go(1));
  const closeRef=useRef(null);
  useEffect(()=>{
    const onKey=(e)=>{ if(e.key==="Escape") onClose(); else if(e.key==="ArrowRight") go(1); else if(e.key==="ArrowLeft") go(-1); };
    document.addEventListener("keydown",onKey);
    const prevOverflow=document.body.style.overflow;
    document.body.style.overflow="hidden";
    if(closeRef.current) closeRef.current.focus();
    return ()=>{ document.removeEventListener("keydown",onKey); document.body.style.overflow=prevOverflow; };
  },[go,onClose]);
  const img=images[index];
  return (
    <div className="jit-lightbox" role="dialog" aria-modal="true" aria-label="Image viewer" onClick={(e)=>{ if(e.target===e.currentTarget) onClose(); }}>
      <div className="jit-lb-top">
        <span className="jit-lb-count">{String(index+1).padStart(2,"0")} / {String(n).padStart(2,"0")}</span>
        <button ref={closeRef} className="jit-lb-close" onClick={onClose} aria-label="Close image viewer"><IconClose/></button>
      </div>
      <div className="jit-lb-stage" {...swipe}>
        <button className="jit-lb-arrow prev" onClick={()=>go(-1)} aria-label="Previous image"><IconChevron dir="left"/></button>
        <figure key={index} className="jit-lb-figure">
          <img src={img.full} alt={img.alt}/>
          <figcaption><b>{img.title}</b>{img.note && <span>{img.note}</span>}</figcaption>
        </figure>
        <button className="jit-lb-arrow next" onClick={()=>go(1)} aria-label="Next image"><IconChevron/></button>
      </div>
      <div className="jit-lb-thumbs">
        {images.map((im,i)=>(
          <button key={i} className={i===index?"is-active":""} onClick={()=>onIndex(i)} aria-label={`Show image ${i+1}: ${im.title}`}>
            <img src={im.thumb} alt="" loading="lazy" onError={(e)=>{e.currentTarget.style.visibility="hidden";}}/>
          </button>
        ))}
      </div>
    </div>
  );
}

function useLightbox(){
  const [state,setState]=useState(null);
  const lastFocus=useRef(null);
  const open=useCallback((images,i)=>{ lastFocus.current=document.activeElement; setState({images,index:i}); },[]);
  const close=useCallback(()=>{ setState(null); if(lastFocus.current && lastFocus.current.focus) lastFocus.current.focus(); },[]);
  const setIndex=useCallback((i)=>setState(s=>s?{...s,index:i}:s),[]);
  const node = state ? <Lightbox images={state.images} index={state.index} onClose={close} onIndex={setIndex}/> : null;
  return [open,node];
}

/* ---------- Sections ---------- */
const GALLERY = [
  {id:"1690065587467-d0e0f6d778de", alt:"Paved walkway lined with trees", title:"Paved, tree-lined walkways"},
  {id:"1782027405450-2a40c287c13b", alt:"Wide tree-lined road", title:"Wide internal roads"},
  {id:"1494380982332-dfc36fbfece6", alt:"Aerial view of homes along a planned street", title:"Planned streets and plots"},
].map(g=>({...g, full:unsplash(g.id,2000), thumb:unsplash(g.id,240), note:"Representative image"}));

export function Amenities(){
  const items=[
    {icon:<IconRoad/>, t:"Wide, paved roads", d:"30–40 ft internal roads laid out before plots are sold, not after."},
    {icon:<IconTree/>, t:"Parks & green belts", d:"Dedicated green pockets in every site layout, not an afterthought."},
    {icon:<IconGate/>, t:"Boundary wall & gate", d:"Every site is fenced and gated as part of the base development."},
    {icon:<IconDrop/>, t:"Underground drainage", d:"Piped drainage laid before roads, avoiding waterlogging later."},
    {icon:<IconLamp/>, t:"Street lighting", d:"Lit internal roads across every developed block."},
    {icon:<IconWall/>, t:"Individual plot demarcation", d:"Each plot is pillar-marked on ground, matching the approved map."},
  ];
  const [openViewer,viewer]=useLightbox();
  const sizes=["(max-width:900px) 100vw, 640px","(max-width:900px) 50vw, 420px","(max-width:900px) 50vw, 420px"];
  return (
    <section className="jit-section jit-amenities">
      <div className="jit-wrap">
        <div className="jit-section-head jit-head-split">
          <div data-reveal>
            <div className="kicker">MASTER PLAN</div>
            <h2>What's built before a plot is ever sold</h2>
          </div>
          <p data-reveal style={{"--d":".1s"}}>These aren't add-ons promised for later — they're part of the layout every site is approved with.</p>
        </div>
        <div className="jit-gallery">
          {GALLERY.map((g,i)=>(
            <div className="jit-mask" data-reveal="mask" style={{"--d":`${i*0.12}s`}} key={g.id}>
              <button type="button" className={`jit-frame jit-gallery-item ${i===0?"jit-slant":""}`} onClick={()=>openViewer(GALLERY,i)} aria-label={`View ${g.title} full screen`}>
                <img className="jit-photo" src={unsplash(g.id,i===0?960:700)} srcSet={unsplashSet(g.id)} sizes={sizes[i]} alt={g.alt} loading="lazy" decoding="async" onError={(e)=>{e.currentTarget.style.display="none";}}/>
                <span className="jit-gallery-cap"><span>{g.title}</span><IconExpand/></span>
              </button>
            </div>
          ))}
        </div>
        <div className="jit-amen-grid">
          {items.map((it,i)=>(
            <div className="jit-amen" key={i} data-reveal style={{"--d":`${(i%3)*0.08}s`}}>
              <div className="jit-amen-badge">{it.icon}</div>
              <div><h4>{it.t}</h4><p>{it.d}</p></div>
            </div>
          ))}
        </div>
      </div>
      {viewer}
    </section>
  );
}

export function Nav(){
  const [open,setOpen]=useState(false);
  const [solid,setSolid]=useState(false);
  const [active,setActive]=useState("");
  const links=[["#projects","Projects"],["#process","How It Works"],["#why","Why Us"],["#partner","Partner With Us"],["#contact","Contact"]];
  useEffect(()=>{
    const onScroll=()=>setSolid(window.scrollY>48);
    onScroll();
    window.addEventListener("scroll",onScroll,{passive:true});
    return ()=>window.removeEventListener("scroll",onScroll);
  },[]);
  useEffect(()=>{
    if(!("IntersectionObserver" in window)) return;
    const ids=["projects","process","why","partner","contact"];
    const io=new IntersectionObserver((entries)=>{
      entries.forEach(en=>{ if(en.isIntersecting) setActive("#"+en.target.id); });
    },{rootMargin:"-45% 0px -50% 0px"});
    ids.forEach(id=>{ const el=document.getElementById(id); if(el) io.observe(el); });
    const top=document.getElementById("top");
    const ioTop=new IntersectionObserver(([en])=>{ if(en.isIntersecting) setActive(""); },{rootMargin:"0px 0px -60% 0px"});
    if(top) ioTop.observe(top);
    return ()=>{ io.disconnect(); ioTop.disconnect(); };
  },[]);
  return (
    <>
    <nav className={`jit-nav ${solid||open?"is-solid":"is-top"}`}>
      <div className="jit-wrap jit-navrow">
        <a href="#top" className="jit-brand" onClick={(e)=>scrollToId(e,'#top')}>
          <span className="jit-brand-logo"><img src="/assets/jigyasa-brand.jpg" alt="Jigyasa Group logo"/></span>
          <span className="jit-brand-text">
            <span className="name">Jigyasa Group Of Companies</span><br/>
            <span className="tag">Jigyasa Infra Pvt Ltd</span>
          </span>
        </a>
        <div className="jit-navlinks">{links.map(([href,label])=><a key={href} href={href} className={active===href?"is-active":""} aria-current={active===href?"true":undefined} onClick={(e)=>scrollToId(e,href)}>{label}</a>)}</div>
        <div className="jit-navcta">
          <a className="jit-navphone" href="tel:+919336081002" aria-label="Call +91 93360 81002"><IconPhone/><span>+91 93360 81002</span></a>
          <a className="jit-btn jit-btn-gold" href="#contact" onClick={(e)=>scrollToId(e,'#contact')}>Book a Site Visit</a>
          <a className="jit-btn jit-btn-outline" href="/software">Login</a>
          <button className="jit-menu-toggle" aria-label="Toggle menu" aria-expanded={open} aria-controls="jit-mobile-navigation" onClick={()=>setOpen(!open)}>{open?<IconClose/>:<IconMenu/>}</button>
        </div>
      </div>
      <div id="jit-mobile-navigation" className={`jit-mobile-menu jit-wrap ${open?'open':''}`}>
        <a href="#contact" onClick={(e)=>{setOpen(false);scrollToId(e,'#contact');}}>Book a Site Visit</a>
        {links.map(([href,label])=><a key={href} href={href} onClick={(e)=>{setOpen(false);scrollToId(e,href);}}>{label}</a>)}
        <a href="tel:+919336081002">Call +91 93360 81002</a>
        <a href="/software">Login</a>
      </div>
    </nav>
    </>
  );
}

const HERO_SLIDES = [
  {src:"/assets/hero-construction-building.png", alt:"Residential tower under construction at dusk", caption:"Construction in progress", pos:"68% center", local:true},
  {id:"1494380982332-dfc36fbfece6", alt:"Aerial view of homes along a planned street", caption:"Planned streets and plots", pos:"center"},
  {id:"1782027405450-2a40c287c13b", alt:"Wide tree-lined road", caption:"Wide internal roads", pos:"center"},
  {id:"1668911495278-487418f8f72d", alt:"Modern two-storey home with a green front lawn", caption:"Homes on developed plots", pos:"center"},
];
const HERO_INTERVAL = 7000;

export function Hero(){
  const n=HERO_SLIDES.length;
  const [idx,setIdx]=useState(0);
  const [prev,setPrev]=useState(-1);
  const [loaded,setLoaded]=useState(()=>new Set([0,1]));
  const [userPaused,setUserPaused]=useState(()=>prefersReducedMotion());
  const [visible,setVisible]=useState(true);
  const [docVisible,setDocVisible]=useState(true);
  const ref=useRef(null);
  const playing=!userPaused && visible && docVisible;

  const idxRef=useRef(0);
  const goTo=useCallback((next)=>{
    const target=((next%n)+n)%n, cur=idxRef.current;
    if(target===cur) return;
    idxRef.current=target;
    setPrev(cur);
    setIdx(target);
    setLoaded(s=>{ if(s.has(target) && s.has((target+1)%n)) return s; const t=new Set(s); t.add(target); t.add((target+1)%n); return t; });
  },[n]);
  const step=useCallback((d)=>goTo(idxRef.current+d),[goTo]);

  useEffect(()=>{ if(!playing) return; const t=setTimeout(()=>step(1),HERO_INTERVAL); return ()=>clearTimeout(t); },[idx,playing,step]);
  useEffect(()=>{
    const onVis=()=>setDocVisible(!document.hidden);
    document.addEventListener("visibilitychange",onVis);
    let io;
    if("IntersectionObserver" in window && ref.current){ io=new IntersectionObserver(([en])=>setVisible(en.isIntersecting),{threshold:0.15}); io.observe(ref.current); }
    return ()=>{ document.removeEventListener("visibilitychange",onVis); if(io) io.disconnect(); };
  },[]);
  const swipe=useSwipe(()=>step(-1),()=>step(1));
  const cur=HERO_SLIDES[idx];

  return (
    <header className={`jit-hero ${playing?"":"is-paused"}`} id="top" ref={ref} aria-roledescription="carousel" aria-label="Featured photographs" {...swipe}>
      <div className="jit-hero-slides">
        {HERO_SLIDES.map((s,i)=>(
          <div key={i} className={`jit-hero-slide kb-${i%2} ${i===idx?"is-active":""} ${i===prev?"is-prev":""}`} aria-hidden={i!==idx}>
            {loaded.has(i) && (
              s.local
                ? <img src={s.src} alt={s.alt} style={{objectPosition:s.pos}} fetchPriority={i===0?"high":"auto"} decoding="async"/>
                : <img src={unsplash(s.id,1600)} srcSet={unsplashSet(s.id)} sizes="100vw" alt={s.alt} style={{objectPosition:s.pos}} decoding="async" onError={(e)=>{e.currentTarget.style.display="none";}}/>
            )}
          </div>
        ))}
      </div>
      <div className="jit-hero-shade" aria-hidden="true"/>
      <div className="jit-wrap jit-hero-grid">
        <div>
          <div className="jit-hero-kicker jit-rise">A LUCKNOW-BASED REAL ESTATE DEVELOPER</div>
          <h1 className="jit-rise jit-hero-title" style={{animationDelay:'.08s'}}><span>Land, planned</span> <em>properly.</em></h1>
          <p className="jit-hero-sub jit-rise" style={{animationDelay:'.18s'}}>
            Jigyasa Group Of Companies develops fully-documented residential plots across Lucknow —
            every site surveyed, every payment tracked, every registry followed through to possession.
          </p>
          <div className="jit-hero-actions jit-rise" style={{animationDelay:'.28s'}}>
            <a className="jit-btn jit-btn-gold" href="#contact" onClick={(e)=>scrollToId(e,'#contact')}>Book a Site Visit</a>
            <a className="jit-btn jit-btn-ghost-light" href="#projects" onClick={(e)=>scrollToId(e,'#projects')}>View Current Sites</a>
          </div>
          <div className="jit-hero-stats jit-rise" style={{animationDelay:'.38s'}}>
            <div className="jit-hero-stat"><div className="num"><CountUp to={9} suffix="+"/></div><div className="lbl">Sites developed</div></div>
            <div className="jit-hero-stat"><div className="num"><CountUp to={500} suffix="+"/></div><div className="lbl">Families settled</div></div>
            <div className="jit-hero-stat"><div className="num">2015</div><div className="lbl">ISO 9001 certified</div></div>
          </div>
        </div>
      </div>
      <div className="jit-hero-bar">
        <div className="jit-wrap jit-hero-bar-row">
          <div className="jit-hero-caption" aria-live="polite">
            <span key={idx} className="jit-caption-in">{cur.caption}{!cur.local && <em> · Representative image</em>}</span>
          </div>
          <div className="jit-hero-controls">
            <span className="jit-hero-count">{String(idx+1).padStart(2,"0")}<i>/</i>{String(n).padStart(2,"0")}</span>
            <div className="jit-hero-dots">
              {HERO_SLIDES.map((s,i)=>(
                <button key={i} className={`jit-hero-dot ${i===idx?"is-active":""} ${i<idx?"is-done":""}`} onClick={()=>goTo(i)} aria-label={`Show slide ${i+1}: ${s.caption}`} aria-current={i===idx?"true":undefined}>
                  <span key={i===idx?`a${idx}`:"x"} style={{animationDuration:`${HERO_INTERVAL}ms`}}/>
                </button>
              ))}
            </div>
            <button className="jit-hero-btn" onClick={()=>step(-1)} aria-label="Previous slide"><IconChevron dir="left"/></button>
            <button className="jit-hero-btn" onClick={()=>step(1)} aria-label="Next slide"><IconChevron/></button>
            <button className="jit-hero-btn" onClick={()=>setUserPaused(p=>!p)} aria-label={userPaused?"Play slideshow":"Pause slideshow"}>{userPaused?<IconPlay/>:<IconPause/>}</button>
          </div>
        </div>
      </div>
    </header>
  );
}

export function About(){
  return (
    <section className="jit-section jit-about">
      <div className="jit-wrap jit-about-grid">
        <div className="jit-about-media">
          <div className="jit-mask" data-reveal="mask">
            <div className="jit-frame jit-slant"><img className="jit-photo" data-parallax="34" src={unsplash("1668911495278-487418f8f72d",1000)} srcSet={unsplashSet("1668911495278-487418f8f72d")} sizes="(max-width:900px) 100vw, 560px" alt="Modern two-storey home with a green front lawn" loading="lazy" decoding="async" onError={(e)=>{e.currentTarget.style.display="none";}}/></div>
          </div>
        <div className="jit-about-badge" data-reveal style={{"--d":".25s"}}>
          <div className="row"><span className="k">Entity</span><span className="v">Jigyasa Group Of Companies</span></div>
          <div className="row"><span className="k">Certification</span><span className="v">ISO 9001:2015</span></div>
          <div className="row"><span className="k">Head Office</span><span className="v">Baraulikhalilabad, Lucknow</span></div>
          <div className="row"><span className="k">Focus</span><span className="v">Residential Plot Development</span></div>
        </div>
        </div>
        <div className="jit-about-copy">
          <div className="jit-section-head" style={{marginBottom:'18px'}} data-reveal>
            <div className="kicker">ABOUT US</div>
            <h2>A developer, not just a seller of land</h2>
          </div>
          <p data-reveal style={{"--d":".1s"}}>We plan sites the way a township should be planned first: surveyed layouts, marked plot boundaries,
          and infrastructure that's committed to on paper before a single plot is sold.</p>
          <p data-reveal style={{"--d":".18s"}}>Every buyer's file is tracked from booking to possession — payments, cheque clearance, PLC charges
          and registry status are all logged against the plot, not lost in a filing cabinet.</p>
        </div>
      </div>
    </section>
  );
}

function Swatch({pattern, color}){
  const cols=5, w=100, h=46, gap=3;
  const cw=(w-gap*(cols-1))/cols;
  const rowsPattern=[pattern.slice(0,5), pattern.slice(5,10)];
  return (
    <svg width="100" height="52" viewBox={`0 0 ${w} ${h+6}`} style={{marginBottom:'2px'}}>
      <rect x="0" y="0" width={w} height={h} rx="3" fill="var(--mist)"/>
      {rowsPattern.map((row,ri)=>row.map((filled,ci)=>(
        <rect key={`${ri}-${ci}`}
          x={ci*(cw+gap)+2} y={ri*20+3} width={cw} height="16" rx="1"
          fill={filled ? color : "var(--paper)"} stroke="var(--line)" strokeWidth="0.6"/>
      )))}
      <line x1={0} y1={h/2+1} x2={w} y2={h/2+1} stroke="var(--paper)" strokeWidth="2"/>
    </svg>
  );
}

function projectPhotos(slug,n){
  return Array.from({length:n},(_,i)=>({full:`/assets/projects/${slug}-${i+1}.jpg`, thumb:`/assets/projects/${slug}-${i+1}-t.jpg`}));
}

function ProjectSlideshow({slides,name,loc,status,color,onOpen}){
  const n=slides.length;
  const [idx,setIdx]=useState(0);
  const [hover,setHover]=useState(false);
  const [inView,setInView]=useState(false);
  const [docVisible,setDocVisible]=useState(true);
  const [reduced]=useState(()=>prefersReducedMotion());
  const ref=useRef(null);
  const go=useCallback((d)=>setIdx(i=>(i+d+n)%n),[n]);
  const swipe=useSwipe(()=>go(-1),()=>go(1));
  useEffect(()=>{
    const el=ref.current; if(!el||!("IntersectionObserver" in window)){ setInView(true); return; }
    const io=new IntersectionObserver(([e])=>setInView(e.isIntersecting),{threshold:.25});
    io.observe(el); return ()=>io.disconnect();
  },[]);
  useEffect(()=>{
    const f=()=>setDocVisible(!document.hidden);
    document.addEventListener("visibilitychange",f); return ()=>document.removeEventListener("visibilitychange",f);
  },[]);
  const playing=!reduced && !hover && inView && docVisible && n>1;
  useEffect(()=>{
    if(!playing) return;
    const t=setInterval(()=>setIdx(i=>(i+1)%n),3800);
    return ()=>clearInterval(t);
  },[playing,n,idx]);
  return (
    <div className="jit-frame jit-proj-media jit-proj-show" ref={ref} role="group" aria-roledescription="carousel" aria-label={`${name} site photographs`}
      onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)} onFocus={()=>setHover(true)} onBlur={()=>setHover(false)} {...swipe}>
      <button type="button" className="jit-proj-open" onClick={()=>onOpen(idx)} aria-label={`View ${name} photo ${idx+1} of ${n} full screen`}>
        {slides.map((s,k)=>(
          <img key={s.full} className={`jit-slide ${k===idx?"is-on":""}`} src={s.full} alt={k===idx?`${name}, ${loc} (photo ${k+1} of ${n})`:""} aria-hidden={k!==idx} loading={k<2?"eager":"lazy"} decoding="async"/>
        ))}
      </button>
      <span className="status" style={{background:color}}>{status.toUpperCase()}</span>
      <span className="jit-proj-expand"><IconExpand/></span>
      {n>1 && <>
        <button type="button" className="jit-proj-arrow prev" onClick={()=>go(-1)} aria-label="Previous photo"><IconChevron dir="left"/></button>
        <button type="button" className="jit-proj-arrow next" onClick={()=>go(1)} aria-label="Next photo"><IconChevron/></button>
        <div className="jit-proj-dots" aria-live="off">
          {slides.map((_,k)=><button type="button" key={k} className={k===idx?"is-on":""} onClick={()=>setIdx(k)} aria-label={`Show photo ${k+1}`} aria-current={k===idx}/>)}
        </div>
      </>}
    </div>
  );
}

export function Projects(){
  const data=[
    {name:"Metro Homes", loc:"Birura, Vrindavan Yojna, Lucknow", status:"Booking Open", swatchColor:"#10532A", photos:projectPhotos("metro-homes",4), pattern:[1,1,0,1,0,1,1,0,1,0],
      size:"600–1800 sq ft", rate:"₹2,000 / sq ft",
      sizes:"600, 800, 1000, 1250, 1500, 1800 sq ft",
      amenities:["Pollution-free green area","40 ft wide entrance road","Internal roads 35, 30 and 27 ft wide","Drainage / sewer","Electricity poles and lights","Residential and commercial land","Gated township with boundary wall","Security guard","Park"],
      connectivity:["Nagram Highway, Sevai Chauraha: 1 km","SGPGI: 4 km","Utratia Railway Junction: 1.5 km","Ansal API (Shri Infratech): 1 km","Vrindavan Yojna: 600 m","Lulu Mall: 3 km","Lucknow Airport: 17 min drive","Shaheed Path: 6 min drive","Charbagh: 15 min drive","International Stadium: 20 min drive"]},
    {name:"Sant Vihar", loc:"Birura, Vrindavan Yojna, Lucknow", status:"Phase 2: Limited Units", swatchColor:"#E8AE2C", photos:projectPhotos("sant-vihar",3), pattern:[1,0,1,1,0,0,1,1,0,1],
      size:"600–2100 sq ft", rate:"₹3,000 / sq ft",
      phases:"Phase 1 developed · Phase 2 limited units available",
      sizes:"600, 800, 1000, 1250, 1500, 1800, 2100 sq ft",
      amenities:["Pollution-free green area","Cemented road","Temple","Drainage / sewer","Electricity poles and lights","Residential and commercial land","Gated township with boundary wall","Security guard","Park"],
      connectivity:["Nagram Highway, Sevai Chauraha: 1.5 km","SGPGI: 3.5 km","Utratia Railway Junction: 1 km","Ansal API (Shri Infratech): 1.5 km","Vrindavan Yojna: 300 m","Lulu Mall: 3.5 km","Lucknow Airport: 17 min drive","Shaheed Path: 6 min drive","Charbagh: 15 min drive","International Stadium: 20 min drive"]},
    {name:"Marbella Homes", loc:"Kalli Purab, Tikra, near Lucknow–Raebareli Road", status:"Phase 3: Running", swatchColor:"#093B24", photos:projectPhotos("marbella-homes",5), pattern:[1,1,1,0,1,0,1,0,1,1],
      size:"600–1800 sq ft", rate:"₹1,600 / sq ft", extra:["Title","Freehold"],
      phases:"Phase 1 developed · Phase 2 limited units · Phase 3 running with EMI model",
      sizes:"600, 700, 1000, 1125, 1250, 1375, 1500, 1800 sq ft",
      amenities:["30 ft cemented road","Sewer and STP","Electricity","Park","Commercial space","Gated society","Guard and CCTV"],
      connectivity:["Omaxe City: 500 m","DLF Garden City: 500 m","Raebareli Road: 1.6 km","SGPGI: 3 km","Amausi Airport: 15 min","Charbagh: 15 min"]},
  ];
  const [openViewer,viewer]=useLightbox();
  const albums=data.map(p=>p.photos.map((ph,k)=>({...ph, alt:`${p.name}, ${p.loc} (photo ${k+1} of ${p.photos.length})`, title:`${p.name} — ${p.loc}`})));
  return (
    <section className="jit-section jit-projects" id="projects">
      <div className="jit-wrap">
        <div className="jit-section-head jit-head-split">
          <div data-reveal>
            <div className="kicker">CURRENT SITES</div>
            <h2>Where we're developing right now</h2>
          </div>
          <p data-reveal style={{"--d":".1s"}}>Every site below is under an active layout plan. Site visits are free — bring your questions.</p>
        </div>
        <div className="jit-projects-list">
          {data.map((p,i)=>(
            <article className={`jit-proj-row ${i%2?"is-flip":""}`} key={i}>
              <div className="jit-mask" data-reveal="mask">
                <ProjectSlideshow slides={p.photos} name={p.name} loc={p.loc} status={p.status} color={p.swatchColor} onOpen={(k)=>openViewer(albums[i],k)}/>
              </div>
              <div className="jit-proj-body" data-reveal style={{"--d":".15s"}}>
                <div className="jit-proj-idx">{String(i+1).padStart(2,"0")}<span>/ {String(data.length).padStart(2,"0")}</span></div>
                <div className="jit-proj-title"><h3>{p.name}</h3><Swatch pattern={p.pattern} color={p.swatchColor}/></div>
                <div className="loc"><IconPin/>{p.loc}</div>
                <dl className="jit-proj-specs">
                  <div><dt>Plot size</dt><dd>{p.size}</dd></div>
                  <div><dt>Rate</dt><dd>{p.rate}</dd></div>
                  {p.extra && <div><dt>{p.extra[0]}</dt><dd>{p.extra[1]}</dd></div>}
                  <div><dt>Status</dt><dd>{p.status}</dd></div>
                </dl>
                {p.phases && <p className="jit-proj-phase">{p.phases}</p>}
                <details className="jit-proj-more">
                  <summary>Plot sizes, amenities &amp; connectivity</summary>
                  <h5>Plot sizes</h5><p>{p.sizes}</p>
                  <h5>Amenities</h5><ul>{p.amenities.map(t=><li key={t}>{t}</li>)}</ul>
                  <h5>Connectivity</h5><ul>{p.connectivity.map(t=><li key={t}>{t}</li>)}</ul>
                  <p className="jit-proj-fine">Nearby: hospital, school, market, bank / ATM.</p>
                </details>
                <a className="plink" href="#contact" onClick={(e)=>scrollToId(e,'#contact')}>Enquire about this site <span aria-hidden="true">&#8594;</span></a>
              </div>
            </article>
          ))}
        </div>
      </div>
      {viewer}
    </section>
  );
}

export function Process(){
  const steps=[
    {t:"Site Visit", d:"Walk the actual plot — see boundaries, road access and neighbouring development."},
    {t:"Booking", d:"Reserve your plot with a booking amount; your file opens under your name from day one."},
    {t:"Payment Plan", d:"Choose lump sum or EMI. PLC and any interest is disclosed upfront."},
    {t:"Registry", d:"Once your plan is fully paid, we initiate registry and keep you updated."},
    {t:"Possession", d:"Get physical possession of your plot with all documentation handed over."},
  ];
  return (
    <section className="jit-section jit-process" id="process">
      <div className="jit-wrap">
        <div className="jit-section-head" data-reveal>
          <div className="kicker">HOW IT WORKS</div>
          <h2>From site visit to possession, in five steps</h2>
          <p>The same sequence our team tracks internally for every buyer — nothing skipped, nothing informal.</p>
        </div>
        <div className="jit-steps" data-reveal="line">
          {steps.map((s,i)=>(
            <div className="jit-step" key={i} data-reveal style={{"--d":`${0.15+i*0.12}s`}}>
              <div className="idx">{String(i+1).padStart(2,'0')}</div>
              <h4>{s.t}</h4>
              <p>{s.d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function WhyUs(){
  const items=[
    {icon:<IconDoc/>, t:"A file for every plot", d:"Booking, payments, cheque clearance and registry status are logged against your plot."},
    {icon:<IconCoins/>, t:"Transparent EMI & charges", d:"Interest, PLC and deductions are disclosed at booking — not discovered later."},
    {icon:<IconShield/>, t:"ISO 9001:2015 certified process", d:"Site creation, plot allotment and payment workflows follow a documented, audited standard."},
    {icon:<IconHeadset/>, t:"A follow-up team, not a hotline", d:"A dedicated coordinator reaches out proactively — registry due, possession due, and beyond."},
    {icon:<IconUsers/>, t:"A partner & promoter network", d:"Verified brokers mapped to specific sites, so you always know who represents us."},
  ];
  return (
    <section className="jit-section jit-why" id="why">
      <div className="jit-wrap jit-why-grid">
        <div>
          <div className="jit-section-head" style={{marginBottom:0}} data-reveal>
            <div className="kicker">WHY BUYERS CHOOSE US</div>
            <h2>Process, kept honest</h2>
            <p>Most complaints against plot developers come down to one thing: no record of what was promised.</p>
          </div>
          <div className="jit-mask" data-reveal="mask">
            <div className="jit-frame jit-slant jit-why-media"><img className="jit-photo" data-parallax="30" src={unsplash("1744782351841-9cc6b86a5add",900)} srcSet={unsplashSet("1744782351841-9cc6b86a5add")} sizes="(max-width:900px) 100vw, 520px" alt="Hand holding the keys to a new home" loading="lazy" decoding="async" onError={(e)=>{e.currentTarget.style.display="none";}}/></div>
          </div>
        </div>
        <div className="jit-why-list">
          {items.map((it,i)=>(
            <div className="jit-why-row" key={i} data-reveal style={{"--d":`${i*0.08}s`}}>
              <div className="ico">{it.icon}</div>
              <div><h4>{it.t}</h4><p>{it.d}</p></div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Partner(){
  const roles=[["Partner / Broker","Bring buyers to our sites, earn on every closed booking."],["Promoter","Represent a site full-time with mapped territory."],["Franchise Partner","Run a Jigyasa Group Of Companies office in your city."]];
  return (
    <section className="jit-section jit-partner" id="partner">
      <div className="jit-wrap jit-partner-grid">
        <div data-reveal>
          <div className="jit-hero-kicker" style={{color:'#E8AE2C'}}>PARTNER WITH US</div>
          <h2>Grow with a developer that pays on record</h2>
          <p>Every partner, promoter and franchise is mapped to specific sites — your payouts are tracked on file.</p>
          <a className="jit-btn jit-btn-gold" href="#contact" onClick={(e)=>scrollToId(e,'#contact')} style={{marginTop:'22px',display:'inline-flex'}}>Apply to Partner</a>
        </div>
        <div>
          {roles.map(([t,d],i)=>(
            <div className="jit-partner-role" key={i} data-reveal style={{"--d":`${0.1+i*0.1}s`}}><b>{t}</b><span style={{maxWidth:'22ch',textAlign:'right',color:'#DCEDE4'}}>{d}</span></div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Testimonials(){
  const quotes=[
    {q:"I could see my payment and registry status update every time I paid.", who:"Buyer, Vrindavan Yojna"},
    {q:"The site visit matched exactly what was on paper.", who:"Buyer, Krishna Vihar Extension"},
    {q:"Possession came through faster than I expected.", who:"Buyer, Ganga Residency"},
  ];
  const n=quotes.length;
  const [idx,setIdx]=useState(0);
  const [hold,setHold]=useState(()=>prefersReducedMotion());
  const step=useCallback((d)=>setIdx(i=>(i+d+n)%n),[n]);
  useEffect(()=>{ if(hold) return; const t=setTimeout(()=>step(1),6500); return ()=>clearTimeout(t); },[idx,hold,step]);
  const swipe=useSwipe(()=>step(-1),()=>step(1));
  return (
    <section className="jit-section jit-testimonials">
      <div className="jit-wrap">
        <div className="jit-testi-layout">
          <div className="jit-section-head" data-reveal><div className="kicker">FROM OUR BUYERS</div><h2>What settling in looks like</h2></div>
          <div className="jit-testi-stage" data-reveal style={{"--d":".12s"}} onMouseEnter={()=>setHold(true)} onMouseLeave={()=>setHold(prefersReducedMotion())} onFocus={()=>setHold(true)} onBlur={()=>setHold(prefersReducedMotion())} {...swipe} aria-roledescription="carousel" aria-label="Buyer quotes">
            <div className="jit-testi-quote"><IconQuote/></div>
            <div className="jit-testi-track">
              {quotes.map((t,i)=>(
                <figure className={`jit-testi-slide ${i===idx?"is-active":""}`} key={i} aria-hidden={i!==idx}>
                  <blockquote className="quote">&ldquo;{t.q}&rdquo;</blockquote>
                  <figcaption className="who"><b>{t.who}</b></figcaption>
                </figure>
              ))}
            </div>
            <div className="jit-testi-nav">
              <button onClick={()=>step(-1)} aria-label="Previous quote"><IconChevron dir="left"/></button>
              <div className="jit-testi-dots">{quotes.map((_,i)=><button key={i} className={i===idx?"is-active":""} onClick={()=>setIdx(i)} aria-label={`Show quote ${i+1}`}/>)}</div>
              <button onClick={()=>step(1)} aria-label="Next quote"><IconChevron/></button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// Opens a WhatsApp chat with the office, with the form's details already typed in.
export function callBackLink({name,phone,site}){
  const text=["Hello Jigyasa Group, I would like a call back.","",`Name: ${name.trim()}`,`Phone: ${phone.trim()}`,`Interested in: ${site}`].join("\n");
  return `https://wa.me/919336081002?text=${encodeURIComponent(text)}`;
}

export function Contact(){
  const [form,setForm]=useState({name:"",phone:"",site:"Metro Homes",website:""});
  const [sentLink,setSentLink]=useState("");
  const update=(e)=>setForm(f=>({...f,[e.target.name]:e.target.value}));
  const submit=(e)=>{
    e.preventDefault();
    if(form.website) return; // hidden field: only bots fill it
    const link=callBackLink(form);
    // Opened inside the click itself, otherwise the browser blocks the new tab.
    const tab=window.open(link,"_blank");
    // Also kept in the office software (Follow Up), where the site runs with its server.
    // keepalive finishes it even when this page itself moves on to WhatsApp.
    fetch("/api/enquiries",{method:"POST",keepalive:true,headers:{"Content-Type":"application/json"},body:JSON.stringify({name:form.name.trim(),phone:form.phone.trim(),site:form.site,website:""})}).catch(()=>{});
    if(tab) tab.opener=null; else window.location.href=link;
    setSentLink(link);
    setForm({name:"",phone:"",site:"Metro Homes",website:""});
  };
  return (
    <section className="jit-section jit-contact" id="contact">
      <div className="jit-wrap jit-contact-grid">
        <div>
          <div className="jit-section-head" style={{marginBottom:'22px'}} data-reveal>
            <div className="kicker">GET IN TOUCH</div>
            <h2>Plan a site visit this week</h2>
            <p>Open Monday to Saturday. Walk in, or leave your details for a call back.</p>
          </div>
          <div className="jit-info-row" data-reveal style={{"--d":".08s"}}><div className="ico"><IconPin/></div><div><div className="k">Office Address</div><div className="v">19A/19, Near Shiva Greens Apartments, Vrindavan Yojna, Baraulikhalilabad, Lucknow, Uttar Pradesh – 226029<br/><a href="https://maps.app.goo.gl/1zbHU5GGjY4gVp5c9" target="_blank" rel="noopener noreferrer"><strong>Get directions on Google Maps →</strong></a></div></div></div>
          <div className="jit-info-row" data-reveal style={{"--d":".14s"}}><div className="ico"><IconPhone/></div><div><div className="k">Call Us</div><div className="v"><a href="tel:+919336081002">+91 93360 81002</a></div></div></div>
          <div className="jit-map-frame" data-reveal style={{"--d":".2s"}}>
            <iframe
              title="Jigyasa Group Of Companies office location"
              src="https://maps.google.com/maps?cid=4678464713246467805&z=17&output=embed"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            ></iframe>
          </div>
        </div>
        <div className="jit-form" data-reveal style={{"--d":".1s"}}>
          {sentLink ? (
            <div role="status"><h3>One last step: press Send in WhatsApp</h3><p className="hint">Your details are typed in the WhatsApp chat. Press Send there and a coordinator will call you. You can also call +91 93360 81002.</p><a className="jit-btn jit-btn-gold" href={sentLink} target="_blank" rel="noopener noreferrer">Open WhatsApp again</a></div>
          ) : (
            <form onSubmit={submit} noValidate={false}>
              <h3>Request a call back</h3>
              <p className="hint">Takes under a minute — no obligation.</p>
              <div className="jit-field"><label htmlFor="enq-name">Full name</label><input id="enq-name" name="name" type="text" required maxLength={120} autoComplete="name" placeholder="Your name" value={form.name} onChange={update}/></div>
              <div className="jit-field"><label htmlFor="enq-phone">Phone number</label><input id="enq-phone" name="phone" type="tel" required inputMode="tel" autoComplete="tel" pattern="(\+91 ?)?[6-9][0-9]{9}" title="Enter a 10-digit Indian mobile number" placeholder="10-digit mobile number" value={form.phone} onChange={update}/></div>
              <div className="jit-field"><label htmlFor="enq-site">Which site are you interested in?</label>
                <select id="enq-site" name="site" value={form.site} onChange={update}><option>Metro Homes</option><option>Sant Vihar</option><option>Marbella Homes</option><option>Not sure yet</option></select>
              </div>
              <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.website} onChange={update} style={{position:"absolute",left:"-9999px",width:"1px",height:"1px",opacity:0}}/>
              <button className="jit-btn jit-btn-gold" type="submit">Request Call Back</button>
              <div className="jit-form-note">This opens WhatsApp with your details filled in. By submitting, you agree to be contacted regarding this enquiry.</div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}

export function Footer(){
  return (
    <footer className="jit-footer">
      <div className="jit-wrap jit-foot-cta">
        <div><div className="kicker-light">SITE VISITS ARE FREE</div><h3>Walk the plot before you decide.</h3></div>
        <div className="jit-foot-cta-actions">
          <a className="jit-btn jit-btn-gold" href="#contact" onClick={(e)=>scrollToId(e,'#contact')}>Book a Site Visit</a>
          <a className="jit-btn jit-btn-ghost-light" href="tel:+919336081002"><IconPhone/>+91 93360 81002</a>
        </div>
      </div>
      <div className="jit-wrap jit-foot-grid">
        <div className="jit-footer-brand"><span className="jit-footer-logo"><img src="/assets/jigyasa-brand.jpg" alt="Jigyasa Group logo" loading="lazy"/></span><div><div className="fname">Jigyasa Group Of Companies</div><p className="desc">ISO 9001:2015 certified plot development, from site layout to registry and possession, based in Lucknow.</p></div></div>
        <div><h5>Company</h5><ul>
          <li><a href="#projects" onClick={(e)=>scrollToId(e,'#projects')}>Current Sites</a></li>
          <li><a href="#process" onClick={(e)=>scrollToId(e,'#process')}>How It Works</a></li>
          <li><a href="#why" onClick={(e)=>scrollToId(e,'#why')}>Why Us</a></li>
        </ul></div>
        <div><h5>Know More</h5><ul>
          {INFO_LINKS.map(([slug,label])=><li key={slug}><a href="#" onClick={(e)=>{e.preventDefault();openSubpage(slug);}}>{label}</a></li>)}
        </ul></div>
        <div><h5>Work With Us</h5><ul>
          <li><a href="#partner" onClick={(e)=>scrollToId(e,'#partner')}>Become a Partner</a></li>
          <li><a href="#partner" onClick={(e)=>scrollToId(e,'#partner')}>Franchise Enquiry</a></li>
          <li><a href="#contact" onClick={(e)=>scrollToId(e,'#contact')}>Careers</a></li>
        </ul></div>
        <div><h5>Contact</h5><ul><li>19A/19, Near Shiva Greens Apartments,<br/>Vrindavan Yojna, Baraulikhalilabad,<br/>Lucknow, Uttar Pradesh – 226029</li><li>+91 93360 81002</li></ul></div>
      </div>
      <div className="jit-foot-bottom"><span>© {new Date().getFullYear()} Jigyasa Group Of Companies. All rights reserved.</span><span>Project photographs are from our sites; hero and gallery images are representative.</span></div>
    </footer>
  );
}

export function usePublicSiteEffects(){
  const { loadSiteContent } = useSite();
  useScrollReveal();
  useParallax();
  useEffect(()=>{ loadSiteContent(); },[loadSiteContent]);
}

export default function App(){
  usePublicSiteEffects();
  return (
    <div className="jit-root">
      <Nav/>
      <Hero/>
      <About/>
      <Amenities/>
      <Projects/>
      <Process/>
      <WhyUs/>
      <Partner/>
      <Testimonials/>
      <Contact/>
      <Footer/>
    </div>
  );
}
