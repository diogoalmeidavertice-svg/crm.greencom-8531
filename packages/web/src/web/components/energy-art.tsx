export function EnergyArt() {
  return <svg className="energy-art" viewBox="0 0 720 610" fill="none" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
    <defs><linearGradient id="energy-lines" x1="104" y1="535" x2="622" y2="149" gradientUnits="userSpaceOnUse"><stop stopColor="#c4f04b" stopOpacity="0"/><stop offset=".31" stopColor="#85ac62" stopOpacity=".46"/><stop offset=".73" stopColor="#c4f04b" stopOpacity=".85"/><stop offset="1" stopColor="#c4f04b" stopOpacity=".11"/></linearGradient><radialGradient id="energy-halo"><stop stopColor="#73aa61" stopOpacity=".22"/><stop offset="1" stopColor="#43875b" stopOpacity="0"/></radialGradient><pattern id="energy-grid" width="36" height="36" patternUnits="userSpaceOnUse"><path d="M36 0H0V36" stroke="#a2c79b" strokeOpacity=".12"/></pattern></defs>
    <ellipse cx="514" cy="390" rx="306" ry="238" fill="url(#energy-halo)"/><path d="M0 160h720v450H0z" fill="url(#energy-grid)" opacity=".6"/>
    {Array.from({length: 27}, (_, i) => <path key={i} d={`M ${-135 + i * 10} ${540 + i * 5} C ${190 + i * 12} ${608 - i * 9}, ${130 + i * 8} ${302 - i * 10}, ${356 + i * 3} ${343 - i * 5} S ${532 + i * 4} ${450 + i * 3}, ${696 + i * 5} ${82 + i * 8}`} stroke="url(#energy-lines)" strokeWidth="1" />)}
    <circle cx="508" cy="344" r="5" fill="#c4f04b"/><circle cx="508" cy="344" r="11" stroke="#c4f04b" strokeOpacity=".55"/><circle cx="193" cy="469" r="3" fill="#9bbc71"/><circle cx="636" cy="159" r="3" fill="#a9cf76"/>
  </svg>;
}
