# Logistics Route Optimization

**Logistics Route Optimization plans a delivery round trip and shows how a genetic algorithm makes it shorter, step by step.**

### [Open the live website](https://scarlet-rave.github.io/Logistics-Route-Optimization/)

No installation or account is required, and your changes stay in your browser.

Click street corners to place your stops, then press "Find a route". Move the slider to look back at any generation. The website opens with a sample town, so you can try it immediately.

> Improved version, built in 2026. The original was an Undergraduate group project completed in November 2024.

## Screenshots

The screenshots use a drawn sample town.

![The Plan page, with 18 stops and the route that was found](docs/screenshots/plan.png)

![The Compare page, with the simple method on the left and the genetic algorithm on the right](docs/screenshots/compare.png)

![The Test page, with the average distance for five settings](docs/screenshots/test.png)

## Main features

- Places up to 30 stops and a depot on a map
- Finds a short round trip that follows the streets and bridges
- Plays the search from the first random routes to the final route
- Races the genetic algorithm against a simple method on the same stops
- Tests which settings give the shortest routes
- Shows the delivery order and the distance of each part
- Draws new towns and random stops

## How to use it

1. Click a street corner to add a stop. Click a stop to remove it, or drag it to move it.
2. Press **Find a route**. Press **Find a shorter route** to continue the search.
3. Open **Compare** to see both methods side by side.
4. Open **More** to change the settings or draw a new town.

With a keyboard, select the map and use the arrow keys. Press Enter to add or remove a stop, or D to move the depot.

## How it works

Each candidate is an order of stops. The first generation is random. In every generation, the shorter half stays, pairs of routes are combined into new ones, and part of some routes is reversed.

The distance between two stops is the shortest way along the streets, found with Dijkstra's algorithm. The simple method on the Compare page always drives to the nearest stop that is left.

A genetic algorithm usually finds a good route quickly, but it cannot promise the shortest one.

## What is new in this version

The first version was a Python program that produced one chart. It searched for the best mix of traffic, weather, schedule and vehicle capacity, using delivery times that were random sample numbers. It did not plan a route, so its results are not repeated here.

- **Added:** A map, real route planning, the comparison, saved plans and a phone layout.
- **Corrected:** The algorithm now shortens an actual route, and every distance is calculated from the map.
- **Kept:** The idea of a genetic algorithm where the better half survives, and the five combinations of population and mutation from the report. They can be tested on the Test page.
- **Removed:** The predicted delivery times, because they had no real meaning.

## Important notes

- The towns are invented. Distances are not real, and traffic is not included.
- This is a demonstration, not a tool for planning real deliveries.
- Results can differ a little between runs, because the algorithm uses chance.
- Your changes are saved in **one browser on one device**. Clearing the browser data removes them.

## Project structure

| Section | File Location |
| --- | --- |
| Colours and layout | `css/app.css` |
| Genetic algorithm and simple method | `js/genetic.js` |
| Town, streets and distances | `js/town.js` |
| Drawing the map | `js/map.js` |
| Sample plan and saving | `js/store.js` |
| Pages and buttons | `js/app.js` |
| Tests | `tests/` |

## Run the project locally

**Requirements:** Node.js 22 or newer.

```bash
git clone https://github.com/Scarlet-Rave/Logistics-Route-Optimization.git
cd Logistics-Route-Optimization
npm start
```

Then open http://localhost:4780 in your browser. Run `npm test` to test the calculations.

To test the pages as well, run `npm install` once and then `npm run test:browser`. This requires Google Chrome.

Any change on the `main` branch updates the live website automatically.

**Built with:** HTML, CSS and JavaScript. Playwright is used for testing.

**Credits and usage:** The [Schibsted Grotesk](fonts/SchibstedGrotesk-OFL.txt) font is used under the SIL Open Font License. This project does not have an open-source license yet.
