export const landingImages = {
  hero: '/landing/hero.jpg',
  aboutCampus: '/landing/about-campus.jpg',
  aboutStudents: '/landing/about-students.jpg',
  goals: '/landing/goals.jpg',
  eventOpenDay: '/landing/event-1.jpg',
  eventSports: '/landing/event-2.jpg',
}

export const landingHours = 'Mon – Sat 8:00 – 18:00'

export const defaultFeatureCards = [
  {
    title: 'Special Education',
    body: 'Every child is known, supported, and given room to grow at their own pace.',
  },
  {
    title: 'Full Day Session',
    body: 'A full school day of lessons, care, meals, and guided activity.',
  },
  {
    title: 'Qualified Teachers',
    body: 'Classroom teachers plan lessons, keep records, and stay close to each pupil.',
  },
]

export const defaultAboutPoints = [
  'A calm place for children to learn and belong',
  'Teachers who follow each child’s progress',
  'A school day that families can trust',
]

export const landingCounters = [
  { value: '105', label: 'Certified Teachers' },
  { value: '1552', label: 'Students Enrolled' },
  { value: '97%', label: 'Passing to Universities' },
  { value: '100%', label: 'Satisfied Parents' },
]

export const galleryFilters = ['All', 'Classes', 'Play', 'Campus', 'Activities'] as const

export type GalleryFilter = (typeof galleryFilters)[number]

export const landingGallery: { src: string; alt: string; filter: Exclude<GalleryFilter, 'All'> }[] = [
  { src: '/landing/gallery-1.jpg', alt: 'Pupils writing with a teacher', filter: 'Classes' },
  { src: '/landing/gallery-2.jpg', alt: 'Children playing with blocks', filter: 'Play' },
  { src: '/landing/gallery-3.jpg', alt: 'Art class at easels', filter: 'Activities' },
  { src: '/landing/gallery-4.jpg', alt: 'Pupils reading together', filter: 'Classes' },
  { src: '/landing/gallery-5.jpg', alt: 'Science lesson with plants', filter: 'Classes' },
  { src: '/landing/gallery-6.jpg', alt: 'Sports day football', filter: 'Play' },
  { src: '/landing/gallery-7.jpg', alt: 'Morning assembly', filter: 'Campus' },
  { src: '/landing/gallery-8.jpg', alt: 'School courtyard', filter: 'Campus' },
]

export const landingEvents = [
  {
    day: '09',
    month: 'June',
    time: '09:00 AM',
    title: 'Open Day for new families',
    body: 'Visit classrooms, meet teachers, and ask about admission for the coming term.',
    image: landingImages.eventOpenDay,
  },
  {
    day: '08',
    month: 'June',
    time: '02:00 PM',
    title: 'Sports Day on the school field',
    body: 'Races, team games, and a gathering for pupils, staff, and families.',
    image: landingImages.eventSports,
  },
]
