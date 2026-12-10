// Display bands only: these do not change forecast speeds or impact thresholds.
export const windSpeedBands=[
 {min:0,color:'#d9f3ff'}, {min:10,color:'#67cfff'},
 {min:20,color:'#2584e4'}, {min:30,color:'#00b8a9'},
 {min:40,color:'#66cf35'}, {min:50,color:'#e4e600'},
 {min:62,color:'#ffc400'}, {min:75,color:'#ff8000'},
 {min:88,color:'#f13b28'}, {min:100,color:'#c71950'},
 {min:110,color:'#e000b8'}, {min:135,color:'#8124d6'},
 {min:165,color:'#3c126f'}
] as const;
export function windSpeedColor(value:number|null){if(value===null||!Number.isFinite(value)||value<0)return '#64748b';return [...windSpeedBands].reverse().find(b=>value>=b.min)!.color;}
