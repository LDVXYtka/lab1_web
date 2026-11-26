import { Observable, Subject, timer, switchMap, map, catchError, of, auditTime, startWith } from 'rxjs'

export function createStudentSearch(getStudents) {
  function loadStudents(params) {
    return new Observable(subscriber => {
      const controller = new AbortController()
      getStudents(params, controller.signal)
        .then(data => {
          subscriber.next(data)
          subscriber.complete()
        })
        .catch(error => {
          if (!controller.signal.aborted) subscriber.error(error)
        })
      return () => controller.abort()
    })
  }

  const changes = new Subject()
  const refresh = new Subject()
  const loading = { data: null, loading: true, error: '' }
  const results = changes.pipe(
    switchMap(({ params, delay = 0 }) => timer(delay).pipe(
      switchMap(() => refresh.pipe(auditTime(200), startWith(null))),
      switchMap(() => loadStudents(params).pipe(
        map(data => ({ data, loading: false, error: '' })),
        catchError(error => of({ data: null, loading: false, error: error.message })),
        startWith(loading)
      )),
      startWith(loading)
    ))
  )
  return { changes, refresh, results }
}
