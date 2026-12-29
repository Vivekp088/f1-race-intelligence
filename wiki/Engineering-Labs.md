# Engineering Labs

In the review build, open **Labs** from the main menu. Try changing the air speed from 20 to 40 m/s. Drag quadruples because both the mass flow and the speed change of the air scale with speed in this model. Open the wind tunnel to keep the setting and compare the two wing positions. In **Wake map**, move the probe across the section and watch the pressure change. These are illustrative calculations.

Use the arrow next to **Labs** to open an experiment directly. On a phone, open **Menu** and scroll or filter by name. Each tool describes a question to try, the controls and what its data can support.

Use **Change experiment** above the chart to switch to a different topic. The Back button restores your last directory search. On a phone, the compact summary on the simulation controls returns you to the plot. If the wind tunnel cannot use 3D graphics, compare the two axle loads in the side view, then open the wake map.

## Inspect the car

Choose **Garage** and either the McLaren MCL39 or Aston Martin AMR23. Rotate the car, select a system and turn on **Isolate**. In **Sensors and cameras**, the marker follows your viewpoint. **Replay a signal** opens an archived session. Change from engine speed to gear and look for an upshift. A camera marker describes where a camera could fit. No camera recording is supplied.

## Build a comparison

Choose **Carbon sandwich** and set a reference. Double the core depth. Record the change in sag and mass. Open the mesh check to see how a 1D solver approaches the exact bending solution. Save the JSON and use the notebook to verify your run. Try the same approach with brake cooling or ride height.

## Investigate a real lap

Choose Lap delta and move the cursor. The map uses sector progress reconstructed from speed. Compare the measured clock at a sector line with a calculated split. Gray intervals are missing or tied.

Next, try Braking zones or Lift and coast. Neither switch data nor a brief throttle release reveals driver intent. In Tire trend, find a stint with at least five unflagged laps. Fuel effect keeps that observed fit and changes only stated assumptions. Braking physics starts from hypothetical inputs.

Use **Save run** to preserve settings and **Export CSV** to take calculations into an analysis tool. Open **Sources and reproducibility** to download the Python exercises. Start with the constant-braking benchmark, then compare against drag. See [[Race Studio]] for saved-race replay.

## Tour the site and simulate a lap

Open **Resources → About and site guide** for four three-step tours and the full feature index. In **Labs → Racing lines**, select Shortest and set a reference. Switch to Quickest and click a corner on the diagram. Export the trajectory and try the lap simulation notebook. Compare brake work for two circuits with **Circuit profile** from World Tour or Circuit Passport. The profile uses a reference map. Only the original teaching courses have modeled boundaries.

## Find your starting point

Open **About** from Resources or the footer. Choose your first race, a driver comparison, the inside of a car or pit strategy. Each tour links three steps. Search the directory below the tours to find an individual tool.

## Investigate a pit call

In Labs, select the Bahrain strategy experiment. Choose soft to medium and set the first stop after lap 21. Every time difference should now be zero. Choose two stops, increase the pace loss and watch the distribution move. The faster percentage counts scenarios in which your plan beats the one-stop reference. Change the seed before making a conclusion. A small advantage that disappears deserves another test.

## Compare two detectors

In the sensor experiment start with no injected faults. Any alarm is a false alert against these labels. Switch to mixed faults and inspect the trace. Switch detectors and look for a missed event. Save the result and use the sensor notebook to choose a threshold. This exercise uses copies of a saved lap. The faults are artificial.

## Phase 4 · pick a first project

Use the Labs menu or search from About. Each investigation has a suggested change, a reset control, a table and an explanation of its inputs. On a phone, use the small results strip to return to the chart.

- **Try the championship tie.** Start at Points calculator. Choose the 165-point example, count wins, then remove sprint points. Use Data playground to verify the win counts.
- **Make a prediction.** In Podium predictions, pick a driver and guess whether they reached the top three. Reveal the outcome. Check Accuracy for groups of similar estimates. Use Why this pick to see what moved the estimate.
- **Watch the rain arrive.** Run Weather and tires in Melbourne. Step to the next compound change. Try Teammate pace and limit the comparison to ten laps. Explain why the interval is hidden for very small samples.
- **Count firing pulses.** Compare 2004 and 2025 in Engine eras. Try a steady six-cylinder tone in Engine sound. Choose two strong harmonics and check why RPM disappears.
- **Find a missing signal.** Use Packet detective to compare 80 and 180 ms deadlines. Holding a value can make a gap less distracting, even though its status remains unknown.

Open [the project notes](../docs/labs/phase-4.md) for the data dictionary, equations, limits, references and standard-library Python projects. The owner-only preview awaits release approval.
