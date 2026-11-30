import streamDeck from "@elgato/streamdeck";
import { PomodoroAction } from "./actions/pomodoro";

// Set logging level for development and troubleshooting
streamDeck.logger.setLevel("trace");

// Register the Pomodoro action
streamDeck.actions.registerAction(new PomodoroAction());

// Connect to the Stream Deck software
streamDeck.connect();
