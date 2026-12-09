// Builds assets/data/africa-voxels.json: Africa as a grid of land cells, with
// Nigeria's cells marked, for the home page's voxel map.
//
// Source: Natural Earth 1:50m Admin 0 countries (public domain), as GeoJSON:
//   https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_admin_0_countries.geojson
//
// Usage:
//   node tools/build-africa-voxels.mjs <path to ne_50m_admin_0_countries.geojson>
//
// The output is small and committed, so the site never needs this script or
// the 3 MB source file at run time. Run it again only to change the grid.

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

/** Degrees of longitude and latitude covered by one cell of the grid. */
const CELL_SIZE_DEGREES = 1.25;

/** The box the grid covers: all of mainland Africa and Madagascar. */
const AFRICA_BOUNDS = { west: -18, east: 52, south: -35, north: 38 };

const HIGHLIGHTED_COUNTRY_CODE = 'NGA';

const OUTPUT_PATH = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'data', 'africa-voxels.json');

function readAfricanCountries(geojsonPath) {
  const collection = JSON.parse(readFileSync(geojsonPath, 'utf8'));
  const africanCountries = collection.features.filter((feature) => feature.properties.CONTINENT === 'Africa');

  if (africanCountries.length === 0) {
    throw new Error(`No African countries found in ${geojsonPath}; is it the Natural Earth admin 0 file?`);
  }
  return africanCountries;
}

/** Every outer ring of a Polygon or MultiPolygon, as [longitude, latitude] pairs. */
function outerRingsOf(geometry) {
  if (geometry.type === 'Polygon') {
    return [geometry.coordinates[0]];
  }
  if (geometry.type === 'MultiPolygon') {
    return geometry.coordinates.map((polygon) => polygon[0]);
  }
  throw new Error(`Unsupported geometry type: ${geometry.type}`);
}

/** Ray casting: true when the point lies inside the closed ring. */
function isPointInRing(longitude, latitude, ring) {
  let isInside = false;

  for (let current = 0, previous = ring.length - 1; current < ring.length; previous = current++) {
    const [currentLongitude, currentLatitude] = ring[current];
    const [previousLongitude, previousLatitude] = ring[previous];

    const edgeCrossesLatitude = currentLatitude > latitude !== previousLatitude > latitude;
    if (!edgeCrossesLatitude) {
      continue;
    }

    const edgeLongitudeAtLatitude =
      ((previousLongitude - currentLongitude) * (latitude - currentLatitude)) / (previousLatitude - currentLatitude) +
      currentLongitude;

    if (longitude < edgeLongitudeAtLatitude) {
      isInside = !isInside;
    }
  }
  return isInside;
}

function isPointInCountry(longitude, latitude, country) {
  return outerRingsOf(country.geometry).some((ring) => isPointInRing(longitude, latitude, ring));
}

/** The country whose land holds the point, or null for sea. */
function findCountryAt(longitude, latitude, countries) {
  return countries.find((country) => isPointInCountry(longitude, latitude, country)) ?? null;
}

function buildGrid(countries) {
  const columnCount = Math.round((AFRICA_BOUNDS.east - AFRICA_BOUNDS.west) / CELL_SIZE_DEGREES);
  const rowCount = Math.round((AFRICA_BOUNDS.north - AFRICA_BOUNDS.south) / CELL_SIZE_DEGREES);
  const landCells = [];

  for (let row = 0; row < rowCount; row++) {
    for (let column = 0; column < columnCount; column++) {
      const cellCentreLongitude = AFRICA_BOUNDS.west + (column + 0.5) * CELL_SIZE_DEGREES;
      // Row 0 is the northern edge, so the map reads the right way up.
      const cellCentreLatitude = AFRICA_BOUNDS.north - (row + 0.5) * CELL_SIZE_DEGREES;
      const country = findCountryAt(cellCentreLongitude, cellCentreLatitude, countries);

      if (country !== null) {
        const isHighlighted = country.properties.ADM0_A3 === HIGHLIGHTED_COUNTRY_CODE;
        landCells.push([column, row, isHighlighted ? 1 : 0]);
      }
    }
  }
  return { columnCount, rowCount, landCells };
}

function main() {
  const geojsonPath = process.argv[2];
  if (!geojsonPath) {
    throw new Error('Usage: node tools/build-africa-voxels.mjs <ne_50m_admin_0_countries.geojson>');
  }

  const grid = buildGrid(readAfricanCountries(geojsonPath));
  const highlightedCount = grid.landCells.filter((cell) => cell[2] === 1).length;

  const output = {
    about: 'Africa as land cells for the voxel map. Each cell is [column, row, isNigeria]. Built by tools/build-africa-voxels.mjs from Natural Earth (public domain).',
    cellSizeDegrees: CELL_SIZE_DEGREES,
    bounds: AFRICA_BOUNDS,
    columnCount: grid.columnCount,
    rowCount: grid.rowCount,
    landCells: grid.landCells,
  };
  writeFileSync(OUTPUT_PATH, JSON.stringify(output));

  console.log(`Wrote ${grid.landCells.length} land cells (${highlightedCount} in Nigeria) to ${OUTPUT_PATH}`);
}

main();
