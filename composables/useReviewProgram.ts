interface ReviewProgram {
  enabled: boolean
  commentPoints: number
  photoPoints: number
  minCommentLength: number
  maxPerOrder: number
  maxPerYear: number
  returnDays: number
  emailNotifications: boolean
}

/**
 * Rules of the mundipesos-for-reviews program, as configured in w3.ailoo.cl.
 * Loaded in the browser because product pages are cached for hours.
 * While it loads, or if it fails, the program is treated as off so nothing is promised by mistake.
 */
export const useReviewProgram = () => {
  const { data } = useAsyncData<ReviewProgram>(
    'review-program',
    () => $fetch<ReviewProgram>('/api/reviews/program'),
    {
      server: false,
      lazy: true,
      default: () => ({ enabled: false, commentPoints: 0, photoPoints: 0, minCommentLength: 0, maxPerOrder: 0, maxPerYear: 0, returnDays: 0, emailNotifications: false }),
    },
  )

  return data
}
