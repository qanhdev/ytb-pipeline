import type { ReactNode } from "react";
import { useId } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";

export type NotificationVisual =
  | "stress_pulses"
  | "lock_screen_lottery"
  | "door_knock"
  | "empty_porch"
  | "phantom_buzz"
  | "parked_engine";

const paper = "#f4efe5";
const ink = "#282725";
const muted = "#5e5850";
const rule = "#b5aa9a";
const shade = "#e6dccd";
const alert = "#b9382c";
const serif = 'Georgia, "Times New Roman", serif';
const mono = '"Courier New", monospace';

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const ease = (value: number) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};
const mix = (from: number, to: number, t: number) => from + (to - from) * t;

const Label = ({ x, y, children, color = muted, center = false }: {
  x: number;
  y: number;
  children: ReactNode;
  color?: string;
  center?: boolean;
}) => (
  <text x={x} y={y} fill={color} textAnchor={center ? "middle" : "start"}
    fontFamily={mono} fontWeight={700} fontSize={24} letterSpacing={3}>
    {children}
  </text>
);

const StressPulses = ({ progress, seconds }: { progress: number; seconds: number }) => {
  const peaks = [245, 451, 620];
  const amplitude = [39, 61, 89];
  const traces = [442, 600, 758];
  const sweep = mix(290, 1710, ease(progress / 0.9));
  return (
    <>
      <text x={120} y={239} fontFamily={serif} fontSize={120}>On alert</text>
      <path d="M126 287H1794" stroke={rule} strokeWidth={2} />
      {traces.map((y, row) => {
        const points = Array.from({ length: 361 }, (_, i) => {
          const x = 300 + i * 4;
          const offset = x - 300 - peaks[row] - row * 135;
          const envelope = Math.exp(-Math.abs(offset) / 63);
          const arrival = ease((progress - row * 0.12) / 0.25);
          const pulse = Math.sin(offset / 13 - seconds * 3) * envelope * amplitude[row];
          return `${x},${y + pulse * arrival}`;
        }).join(" ");
        return (
          <g key={y}>
            <Label x={126} y={y + 8}>{["FIRST", "AGAIN", "STILL"][row]}</Label>
            <path d={`M300 ${y}H1740`} stroke={rule} strokeDasharray="2 10" strokeWidth={2} />
            <polyline points={points} fill="none" stroke={row === 2 ? alert : ink}
              strokeWidth={row === 2 ? 5 : 3.5} strokeLinejoin="round" />
          </g>
        );
      })}
      <path d={`M${sweep} 365V837`} stroke={alert} strokeWidth={2} opacity={0.38} />
      <circle cx={sweep} cy={365} r={6} fill={alert} />
    </>
  );
};

const LockScreenLottery = ({ progress }: { progress: number }) => {
  const tile = progress >= 0.69 ? 2 : progress >= 0.23 ? 1 : 0;
  const reveal = ease((progress - (tile === 2 ? 0.69 : 0.23)) / 0.05);
  const landscapes = [
    "M634 745Q775 405 959 631T1286 535V899H634Z",
    "M634 671Q804 832 1015 561T1286 414V899H634Z",
    "M634 808Q829 675 975 719T1286 618V899H634Z",
  ];
  return (
    <>
      <text x={120} y={193} fontFamily={serif} fontSize={85}>Lock screen</text>
      <text x={120} y={280} fontFamily={serif} fontSize={85} fontStyle="italic">lottery</text>
      <path d="M126 327H471" stroke={rule} strokeWidth={2} />
      <path d="M1472 420V622" stroke={rule} strokeWidth={2} />
      {[0, 1, 2].map((i) => (
        <circle key={i} cx={1472} cy={420 + i * 101} r={12}
          fill={i === tile ? (tile === 2 ? alert : ink) : paper}
          stroke={i === tile ? (tile === 2 ? alert : ink) : rule} strokeWidth={2} />
      ))}
      <text x={1505} y={430 + tile * 101} fontSize={30} fill={tile === 2 ? alert : ink}>
        {["Checking", "Another offer", "Good news"][tile]}
      </text>
      <svg x={634} y={88} width={652} height={812} viewBox="634 88 652 812"
        style={{ borderRadius: 46 }} overflow="hidden">
        <rect x={634} y={88} width={652} height={812} fill={["#d9d0c4", "#c8cbc1", "#e2c7b3"][tile]} />
        <circle cx={1105} cy={606} r={172} fill={paper} opacity={0.56} />
        <path d={landscapes[tile]} fill={["#9d9b88", "#8b9991", "#ad8474"][tile]} />
        <path d="M634 816Q834 691 998 805T1286 735V900H634Z" fill={ink} opacity={0.82} />
        <path d="M950 159v-8a10 10 0 0 1 20 0v8m-24 0h28v21h-28Z"
          fill="none" stroke={ink} strokeWidth={3} strokeLinejoin="round" />
        <text x={960} y={253} textAnchor="middle" fontSize={25}>Tuesday, October 14</text>
        <text x={960} y={412} textAnchor="middle" fontSize={153}
          fontWeight={600} letterSpacing={-8}>{["09:41", "10:07", "10:28"][tile]}</text>
        {tile > 0 && (
          <g opacity={reveal} transform={`translate(0 ${mix(-22, 0, reveal)})`}>
            <rect x={669} y={479} width={582} height={119} rx={26} fill={paper} />
            <circle cx={720} cy={538} r={24} fill={tile === 2 ? alert : muted} />
            <path d="M709 530h22v13h-13l-6 5v-5h-3Z" fill={paper} />
            <text x={765} y={530} fontSize={24} fontWeight={700}>{tile === 2 ? "Messages" : "Pizza offer"}</text>
            <text x={765} y={564} fontSize={24}>{tile === 2 ? "I got the job!" : "Save 15% tonight"}</text>
          </g>
        )}
        <path d="M897 866H1023" stroke={paper} strokeWidth={5} strokeLinecap="round" />
      </svg>
      <rect x={634} y={88} width={652} height={812} rx={46} fill="none" stroke={ink} strokeWidth={3} />
    </>
  );
};

const DoorKnock = ({ progress }: { progress: number }) => {
  const spread = ease((progress - 0.24) / 0.45);
  const sheet = ease((progress - 0.51) / 0.25);
  const knock = Math.sin(Math.PI * clamp((progress - 0.06) / 0.16)) ** 2;
  const rippleWidth = mix(100, 1090, spread);
  const rippleHeight = mix(100, 660, spread);
  return (
    <>
      <Label x={126} y={131}>THE COST OF A KNOCK</Label>
      <g opacity={1 - ease((progress - 0.35) / 0.23)} transform={`translate(${knock * -8} 0)`}>
        <path d="M536 842V210H1082V842M555 842V229H1063V842M492 842H1126"
          fill="none" stroke={ink} strokeWidth={6} />
        <path d="M586 255H1002V518H586ZM586 547H1002V800H586Z"
          fill={shade} stroke={ink} strokeWidth={3} />
        <circle cx={1032} cy={557} r={16} fill={ink} />
        <path d="M1002 486l-28-22m19 60-38-4m48 43-31 18"
          fill="none" stroke={alert} strokeWidth={5} opacity={knock} />
      </g>
      {[0, 1, 2].map((index) => {
        const wave = (progress - 0.08 - index * 0.084) / 0.42;
        return <circle key={index} cx={1032} cy={525} r={mix(27, 374, ease(wave))}
          fill="none" stroke={alert} strokeWidth={4}
          opacity={Math.sin(Math.PI * clamp(wave)) * (1 - sheet) * 0.72} />;
      })}
      <rect x={mix(1032, 960, spread) - rippleWidth / 2}
        y={mix(525, 543, spread) - rippleHeight / 2}
        width={rippleWidth} height={rippleHeight} rx={mix(50, 5, spread)}
        fill={paper} fillOpacity={sheet} stroke={alert} strokeWidth={mix(5, 2, spread)}
        opacity={ease((progress - 0.13) / 0.13)} />
      <g opacity={sheet}>
        <text x={478} y={337} fontFamily={serif} fontSize={73}>Attention budget</text>
        <Label x={481} y={427}>ITEM</Label>
        <Label x={1133} y={427}>COST</Label>
        <path d="M478 455H1442M478 570H1442M478 685H1442M478 800H1442M1085 455V800"
          fill="none" stroke={rule} strokeWidth={2} />
        <text x={481} y={528} fontSize={33}>The interruption</text>
        <text x={481} y={644} fontSize={33}>Getting back on track</text>
        <path d="M1135 523H1262M1135 638H1375" stroke={alert}
          strokeWidth={13} strokeDasharray="240"
          strokeDashoffset={240 * (1 - ease((progress - 0.65) / 0.24))} />
      </g>
    </>
  );
};

const EmptyPorch = ({ seconds }: { seconds: number }) => {
  const sway = Math.sin(seconds * 2.5) * 15 + Math.sin(seconds * 4.4) * 4;
  return (
    <>
      <text x={120} y={205} fontFamily={serif} fontSize={96}>Nobody there</text>
      <path d="M124 244H524" stroke={rule} strokeWidth={2} />
      <path d="M700 341L1040 127H1360L1640 341Z" fill={shade} stroke={ink} strokeWidth={5} />
      <path d="M737 322L1050 148H1349L1601 322M700 342H1640V368H700Z"
        fill="none" stroke={ink} strokeWidth={4} />
      <path d="M752 368H1594V740H752Z" fill="#ebe3d6" stroke={ink} strokeWidth={4} />
      <path d="M762 403H1583M762 439H1583M762 475H1583M762 511H1583M762 547H1583
        M762 583H1583M762 619H1583M762 655H1583M762 691H1583M762 727H1583"
        stroke={rule} strokeWidth={2} fill="none" />
      <path d="M1073 740V400H1341V740" fill={shade} stroke={ink} strokeWidth={6} />
      <path d="M1095 739V422H1319V739M1121 459H1293V562H1121ZM1121 596H1293V710H1121Z"
        fill="none" stroke={ink} strokeWidth={3} />
      <circle cx={1285} cy={581} r={8} fill={ink} />
      <rect x={822} y={434} width={192} height={200} fill={paper} stroke={ink} strokeWidth={5} />
      <rect x={836} y={448} width={164} height={172} fill="#d3c9bb" stroke={ink} strokeWidth={2} />
      <path d={`M844 451H937Q${928 + sway} 509 ${929 + sway} 534T${917 + sway} 608
        Q887 615 844 608Z`} fill={paper} stroke={muted} strokeWidth={2} />
      <path d={`M872 452Q${871 + sway * 0.7} 525 ${861 + sway} 607M905 452Q${897 + sway} 533 ${891 + sway} 610`}
        stroke={rule} strokeWidth={2} fill="none" />
      <path d="M918 448V620M836 534H1000M811 634H1024" fill="none" stroke={ink} strokeWidth={3} />
      <path d="M752 740H1594L1655 802H691ZM691 802H1655V827H691ZM662 827H1684V853H662Z"
        fill={paper} stroke={ink} strokeWidth={4} strokeLinejoin="round" />
      <path d="M821 742L793 801M951 742L935 801M1206 742V801M1463 742L1484 801M1530 742L1560 801"
        fill="none" stroke={rule} strokeWidth={2} />
      <path d="M721 368H751V746H721ZM1593 368H1623V746H1593Z" fill={paper} stroke={ink} strokeWidth={4} />
      <path d="M573 854H1759" stroke={rule} strokeWidth={2} />
    </>
  );
};

const PhantomBuzz = ({ progress }: { progress: number }) => {
  const screen = useId();
  const brushing = ease((progress - 0.08) / 0.62);
  const brush = mix(-155, 112, brushing);
  const flex = 17 * Math.sin(Math.PI * brushing);
  return (
    <>
      <text x={120} y={197} fontFamily={serif} fontSize={96}>Phantom buzz</text>
      <path d="M124 238H1796M960 296V891" stroke={rule} strokeWidth={2} />
      <Label x={126} y={310}>FABRIC BRUSH</Label>
      <Label x={1020} y={310}>PHONE CHECK</Label>
      <path d="M126 791Q469 715 870 791" fill="none" stroke={rule} strokeWidth={2} />
      <g transform={`translate(${brush} 0)`}>
        <path d={`M285 433Q440 383 685 495L${704 + flex} 662Q491 556 322 670Z`}
          fill={shade} stroke={ink} strokeWidth={4} />
        {Array.from({ length: 9 }, (_, i) => (
          <path key={i} d={`M${307 + i * 40} ${427 + i * i}Q${346 + i * 36} 519 ${345 + i * 42 + flex} ${654 - i * (8 - i)}`}
            stroke={muted} strokeWidth={1.5} fill="none" opacity={0.67} />
        ))}
        <path d={`M322 655Q489 548 ${700 + flex} 647`} stroke={ink} strokeWidth={2}
          strokeDasharray="4 7" fill="none" />
      </g>
      <path d="M251 707q-19-20-51-21m71 52q-37 2-54 14m93-63q-8-28-34-46"
        fill="none" stroke={alert} strokeWidth={4} strokeLinecap="round"
        opacity={Math.sin(Math.PI * brushing)} />
      <defs>
        <linearGradient id={screen} x2="0%" y2="100%">
          <stop stopColor="#3c4d50" />
          <stop offset="1" stopColor="#171e23" />
        </linearGradient>
      </defs>
      <rect x={1242} y={381} width={291} height={513} rx={49} fill="#786f64" opacity={0.23} />
      <path d="M1230 474v43m0 14v30m290-76v75" stroke={muted} strokeWidth={8} strokeLinecap="round" />
      <rect x={1231} y={367} width={288} height={514} rx={47} fill="#242321" stroke="#716c63" strokeWidth={4} />
      <rect x={1243} y={379} width={264} height={490} rx={37} fill={`url(#${screen})`} />
      <path d="M1243 724Q1350 608 1507 655V829Q1507 869 1470 869H1280Q1243 869 1243 829Z"
        fill="#708681" opacity={0.2} />
      <rect x={1337} y={394} width={76} height={21} rx={11} fill="#181817" />
      <circle cx={1399} cy={404.5} r={3} fill="#424c57" />
      <path d="M1466 404h18v8h-18Zm19 2h3v4h-3Z" fill={paper} />
      <text x={1375} y={457} textAnchor="middle" fontSize={16} fill={paper}>Tuesday, October 14</text>
      <text x={1375} y={535} textAnchor="middle" fontSize={72}
        fontWeight={600} letterSpacing={-4} fill={paper}>10:28</text>
      <path d="M1335 850H1415" stroke={paper} strokeWidth={4} strokeLinecap="round" opacity={0.8} />
      <path d="M1520 667H1560" stroke={rule} strokeWidth={2} />
      <Label x={1575} y={674} color={ink}>0 ALERTS</Label>
    </>
  );
};

const dialPoint = (radius: number, value: number) => {
  const angle = (-146 + value / 8 * 292) * Math.PI / 180;
  return { x: radius * Math.sin(angle), y: -radius * Math.cos(angle) };
};

const ParkedEngine = ({ progress, seconds }: { progress: number; seconds: number }) => {
  const climb = ease((progress - 0.1) / 0.35);
  const trembling = Math.sin(seconds * 14) * 0.07 * Math.sin(Math.PI * climb);
  const rpm = 0.7 + 3.3 * climb + trembling;
  const start = dialPoint(301, 0);
  const end = dialPoint(301, 8);
  return (
    <>
      <text x={120} y={193} fontFamily={serif} fontSize={92}>Parked.</text>
      <text x={120} y={286} fontFamily={serif} fontSize={82} fontStyle="italic">Engine revving.</text>
      <path d="M128 334H665" stroke={rule} strokeWidth={2} />
      <g transform="translate(1080 522)">
        <circle r={372} fill={shade} stroke={ink} strokeWidth={4} />
        <circle r={354} fill={paper} stroke={rule} strokeWidth={2} />
        <path d={`M${start.x} ${start.y}A301 301 0 1 1 ${end.x} ${end.y}`}
          fill="none" stroke={rule} strokeWidth={2} />
        {Array.from({ length: 41 }, (_, index) => {
          const value = index / 5;
          const major = index % 5 === 0;
          const outer = dialPoint(321, value);
          const inner = dialPoint(major ? 285 : 307, value);
          const numeral = dialPoint(250, value);
          return (
            <g key={index}>
              <line x1={outer.x} y1={outer.y} x2={inner.x} y2={inner.y}
                stroke={value >= 7 ? alert : ink} strokeWidth={major ? 5 : 2} />
              {major && <text x={numeral.x} y={numeral.y} dy=".34em" fontSize={34}
                fontWeight={700} textAnchor="middle">{value}</text>}
            </g>
          );
        })}
        <g transform={`rotate(${-146 + rpm / 8 * 292})`}>
          <path d="M-9 37L-5-229L0-276L5-229L9 37Z" fill={alert} />
        </g>
        <circle r={22} fill={ink} />
        <circle r={7} fill={paper} />
        <Label x={0} y={124} center>RPM × 1000</Label>
        <text x={0} y={195} textAnchor="middle" fontFamily={mono} fontSize={53}
          fill={alert} fontWeight={700}>{Math.round(rpm * 1000 / 100) * 100}</text>
      </g>
      <rect x={1521} y={408} width={255} height={220} rx={10} fill={ink} />
      <text x={1648} y={537} textAnchor="middle" fill={paper} fontFamily={mono} fontSize={123}>0</text>
      <Label x={1648} y={585} center color={paper}>MPH</Label>
      <Label x={1648} y={684} center color={ink}>PARK</Label>
    </>
  );
};

export function NotificationEditorial({ visual, duration }: {
  visual: NotificationVisual;
  duration: number;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const seconds = frame / fps;
  const progress = clamp(frame / Math.max(1, duration - 1));
  const scenes: Record<NotificationVisual, ReactNode> = {
    stress_pulses: <StressPulses progress={progress} seconds={seconds} />,
    lock_screen_lottery: <LockScreenLottery progress={progress} />,
    door_knock: <DoorKnock progress={progress} />,
    empty_porch: <EmptyPorch seconds={seconds} />,
    phantom_buzz: <PhantomBuzz progress={progress} />,
    parked_engine: <ParkedEngine progress={progress} seconds={seconds} />,
  };

  return (
    <AbsoluteFill style={{ backgroundColor: paper }}>
      <svg width="100%" height="100%" viewBox="0 0 1920 1080" role="img"
        aria-label={visual.replace(/_/g, " ")} fill={ink} fontFamily="Arial, sans-serif">
        <svg width={1920} height={960} overflow="hidden">
          {scenes[visual]}
        </svg>
      </svg>
    </AbsoluteFill>
  );
}
