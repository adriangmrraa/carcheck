import { projectCourses } from '../certificaciones/verificar.mjs';

const nodes = document.querySelectorAll('[data-course-cert]');
const number = new Intl.NumberFormat('es-AR',{maximumFractionDigits:2});
if (nodes.length) {
  try {
    const response = await fetch(new URL('../certificaciones/courses.json',import.meta.url),
      {credentials:'same-origin',redirect:'error'});
    if (response.ok) {
      const courses = projectCourses(await response.json(),new URL('../',import.meta.url).href);
      if (courses) {
        for(const node of nodes) {
          const course = courses.find(({id})=>id===node.dataset.courseCert);
          if(!course) continue;
          const duration = course.hours===null?'horas a confirmar':number.format(course.hours)+' h';
          const modality = course.modality??'modalidad a confirmar';
          node.textContent = duration + ' · ' + modality + (course.certifiable && course.hours!==null && course.modality ? ' · Emite certificado' : '');
        }
      }
    }
  } catch { /* Keep the unconfirmed server markup on catalog or network failure. */ }
}
