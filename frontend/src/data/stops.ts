import demo from "./demoQuestions.json";

export const ROUTE_CODE = "40H";
export const ROUTE_DIRECTION = "To Anna Square";

// A default question shown as a button on the phone and kiosk screens.
// Answers come from demoQuestions.json (fixed text), not from AI or the backend.
export interface DefaultBusQuestion {
  id: string;
  default: boolean;
  shortLabel: string;
  tamilLabel: string;
  questionEn: string;
  questionTa: string;
  keywords: readonly string[];
  answerEn: string;
  answerTa: string;
}

// Every demo question (default and spoken-only). Used by the matcher.
export const ALL_DEMO_QUESTIONS: readonly DefaultBusQuestion[] =
  demo.questions as readonly DefaultBusQuestion[];

// The buttons shown on the phone and kiosk screens.
export const DEFAULT_BUS_QUESTIONS: readonly DefaultBusQuestion[] =
  ALL_DEMO_QUESTIONS.filter((q) => q.default);

export const STOPS = [
  "Pattabiram Terminal",
  "Avadi Terminal",
  "Murugappa Polytechnic",
  "Vaishnavi Nagar",
  "Thirumullaivoyal",
  "Ambattur OT Bus Stand",
  "Canara Bank",
  "Dunlop",
  "Telephone Exchange",
  "Ambattur Industrial Estate",
  "Britannia Bus Stop Padi",
  "Padi Lucas TVS",
  "Anna Nagar West Depot",
  "Thirumangalam",
  "12th Main Road",
  "Blue Star",
  "Anna Nagar Roundtana",
  "Anna Arch",
  "Metha Nagar",
  "Nungambakkam Railway Station",
  "Loyala College",
  "Metrological Department Sterling Road",
  "Womens Christian College",
  "D P I",
  "Ethiraj College",
  "Quaid E Millath Arts College",
  "Lic",
  "Shanthi Theatre",
  "D1 Police Station",
  "Bells Road",
  "Gosha Or Kasthuribai Hospital",
  "Triplicane",
  "Kannagi Statue Or Presidency College",
  "Marina Beach",
  "Madras University",
  "Anna Square",
] as const;

export type StopName = (typeof STOPS)[number];
