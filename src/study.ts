import data from './data/porur.json'

export type Footprint = {
  polygon: number[][]
  height: number
  id?: string
  study?: boolean
  osmWay?: number
  name?: string
}

export type StudyBuilding = Footprint & { id: string; osmWay: number }

export const mappedBuildings = (data.buildings as Footprint[]).filter(
  (building): building is StudyBuilding =>
    building.study === true && typeof building.id === 'string' && typeof building.osmWay === 'number',
)

export const studyBuildings: StudyBuilding[] = [...data.candidates, ...mappedBuildings]

export function footprintArea(polygon: number[][]) {
  return (
    Math.abs(
      polygon.reduce((sum, [x, y], i) => {
        const [nextX, nextY] = polygon[(i + 1) % polygon.length]
        return sum + x * nextY - y * nextX
      }, 0),
    ) / 2
  )
}
