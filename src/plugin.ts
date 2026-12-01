import streamDeck from "@elgato/streamdeck";
import { DeadlineAction } from "./actions/deadline";
import { PomodoroAction } from "./actions/pomodoro";
import { WeekNumberAction } from "./actions/week-number";

// Set logging level for development and troubleshooting
streamDeck.logger.setLevel("trace");

// Register actions
streamDeck.actions.registerAction(new PomodoroAction());
streamDeck.actions.registerAction(new DeadlineAction());
streamDeck.actions.registerAction(new WeekNumberAction());

// Connect to the Stream Deck software
streamDeck.connect();
